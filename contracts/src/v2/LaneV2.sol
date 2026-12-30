// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "../CleanLaneTradeModule.sol";
import "../CleanLaneCustomData.sol";
import {Registry, Router, PresetFees, IOpenFourPresetValidator} from "../CleanLanePresetValidator.sol";
import {ParamDescriptor as Field, ModuleEncodeSchema as Schema} from "openfour/libraries/OpenFourTypes.sol";

interface IOpenFourModuleSchema {
    function moduleEncodeSchema() external pure returns (Schema memory);
}

interface RootSource {
    function root() external view returns (uint256);
}

library Policy {
    struct Trade {
        uint8 mode;
        uint32 duration;
    }

    struct Data {
        uint256 supply;
        address curator;
        address recipient;
        uint32 minBuyers;
    }

    function trade(bytes calldata raw) internal pure returns (Trade memory a) {
        require(raw.length == 64);
        a = abi.decode(raw, (Trade));
        require(a.mode <= 1 && a.duration >= 60 && a.duration <= 45 days);
    }

    function data(bytes calldata raw) internal view returns (Data memory a) {
        require(raw.length == 128);
        a = abi.decode(raw, (Data));
        require(
            a.supply >= 100 && a.curator.code.length > 0 && a.recipient != address(0) && a.minBuyers >= 3
                && a.minBuyers <= 100
        );
    }

    function field(string memory name, string memory typ, string memory d) internal pure returns (Field memory) {
        return Field(name, typ, 0, false, name, d, "", "", "");
    }
}

contract LaneTradeV2 is Bound, IOpenFourTradeModule, IOpenFourModuleSchema {
    bytes private raw;
    uint8 public mode;
    uint256 public end;
    uint256 public duration;
    error InvalidOrder();
    error InvalidProofOrQuota();
    error MembersOnly();
    constructor(address c, address d) Bound(c, d) {}

    function descriptor() external view returns (bytes8, string memory, string memory) {
        return (bytes8(keccak256("module.trade.clean_lane_v2")), "module.trade.clean_lane_v2", version);
    }

    function moduleEncodeSchema() external pure returns (Schema memory s) {
        s = Schema("trade", 1, new Field[](2));
        s.params[0] = Policy.field("mode", "uint8", "0");
        s.params[1] = Policy.field("duration", "uint32", "2592000");
    }

    function init(address t, address c, bytes calldata args, string calldata v) external {
        bind(t, c, v);
        Policy.Trade memory a = Policy.trade(args);
        raw = args;
        mode = a.mode;
        duration = a.duration;
        end = block.timestamp + duration;
    }

    function getInitParams() external view returns (bytes memory) {
        return raw;
    }

    function deny(bytes4 why) private pure returns (T.TradeResult memory r) {
        r.revertData = abi.encodeWithSelector(why);
    }

    function evaluate(T.TradeContext calldata x) external view returns (T.TradeResult memory r) {
        if (x.token != token || token == address(0) || x.amount == 0) return deny(InvalidOrder.selector);
        r.allowed = true;
        r.maxAmount = type(uint256).max;
        if (!x.isBuy) return r;
        (,,,,,, uint256 supply,,,,,,,,, address dm,,,, bool nativeWall) = IOpenFourCore(core).tokens(token);
        LaneDataV2 d = LaneDataV2(dm);
        if (nativeWall || dm == address(0) || d.token() != token || d.cap() != supply / 100) {
            return deny(InvalidOrder.selector);
        }
        if (block.timestamp >= end) return r;
        if (x.proof.length != 0) {
            if (d.eligible(x.trader, x.amount, x.proof) == 0) return deny(InvalidProofOrQuota.selector);
            return r;
        }
        if (mode == 1) return deny(MembersOnly.selector);
        (,,, uint16 limit,,,,,,,) = IOpenFourCore(core).feeRouter().feeConfig();
        uint16[6] memory rates = [uint16(1000), 750, 500, 300, 150, 50];
        uint16 bps = rates[(block.timestamp + duration - end) * 6 / duration];
        if (bps > limit) bps = limit;
        if (bps > 0) {
            r.fees = new T.FeeTier[](1);
            r.fees[0] = T.FeeTier(d.recipient(), bps);
        }
    }
}

contract LaneDataV2 is Bound, IOpenFourCustomDataModule, IOpenFourModuleSchema {
    using InternalLeanIMT for LeanIMTData;
    CleanLaneVerifier public immutable verifier;
    CleanLaneBadgeVerifier public immutable badgeVerifier;
    bytes private raw;
    address public curator;
    address public recipient;
    uint256 public minBuyers;
    uint256 public cap;
    mapping(uint256 => uint256) public nullifierSpent;
    mapping(uint256 => bool) public claimed;
    LeanIMTData private buyers;
    event Discount(uint256 indexed nullifier, address indexed trader, uint256 amount);
    event Badge(uint256 indexed badgeId, address indexed claimer);

    constructor(address c, address d, CleanLaneVerifier v, CleanLaneBadgeVerifier b) Bound(c, d) {
        verifier = v;
        badgeVerifier = b;
    }

    function descriptor() external view returns (bytes8, string memory, string memory) {
        return (bytes8(keccak256("module.data.clean_lane_v2")), "module.data.clean_lane_v2", version);
    }

    function moduleEncodeSchema() external pure returns (Schema memory s) {
        s = Schema("data", 1, new Field[](4));
        s.params[0] = Policy.field("supply", "uint256", "1000000000000000000000000");
        s.params[1] = Policy.field("curator", "address", "");
        s.params[2] = Policy.field("recipient", "address", "");
        s.params[3] = Policy.field("minBuyers", "uint32", "3");
    }

    function init(address t, address c, bytes calldata args, string calldata v) external {
        bind(t, c, v);
        Policy.Data memory a = Policy.data(args);
        raw = args;
        cap = a.supply / 100;
        curator = a.curator;
        recipient = a.recipient;
        minBuyers = a.minBuyers;
    }

    function getInitParams() external view returns (bytes memory) {
        return raw;
    }

    function cleanSetRoot() public view returns (uint256) {
        return RootSource(curator).root();
    }

    function earlyBuyersRoot() public view returns (uint256) {
        return buyers._root();
    }

    function closeTime() public view returns (uint256) {
        (,,,,,,,,,,,, address tm,,,,,,,) = IOpenFourCore(core).tokens(token);
        return LaneTradeV2(tm).end();
    }

    function eligible(address trader, uint256 amount, bytes calldata proof) public view returns (uint256) {
        if (proof.length != 480 || amount == 0) return 0;
        (uint256[2] memory a, uint256[2][2] memory b, uint256[2] memory c, uint256[7] memory p) =
            abi.decode(proof, (uint256[2], uint256[2][2], uint256[2], uint256[7]));
        if (
            p[0] == 0 || p[1] == 0 || p[1] != cleanSetRoot() || p[2] != uint160(token) || p[3] != uint160(trader)
                || p[4] != p[2] || p[5] != block.chainid || p[6] != amount || amount > cap - nullifierSpent[p[0]]
        ) return 0;
        try verifier.verifyProof{gas: 400000}(a, b, c, p) returns (bool ok) {
            return ok ? p[0] : 0;
        } catch {
            return 0;
        }
    }

    function afterHook(T.TradeHookContext calldata x) external {
        require(msg.sender == core && x.token == token);
        if (!x.isBuy || x.proof.length == 0 || x.executedAmount == 0 || block.timestamp >= closeTime()) return;
        uint256 n = eligible(x.trader, x.requestedAmount, x.proof);
        require(n != 0 && x.executedAmount <= x.requestedAmount);
        if (nullifierSpent[n] == 0) buyers._insert(n);
        nullifierSpent[n] += x.executedAmount;
        emit Discount(n, x.trader, x.executedAmount);
    }

    function onMigrate(T.MigrateHookContext calldata x) external view {
        require(msg.sender == core && x.token == token);
    }

    function claimBadge(bytes calldata proof, uint256[6] calldata p) external {
        require(
            buyers.size >= minBuyers && block.timestamp >= closeTime() && p[1] == earlyBuyersRoot() && !claimed[p[0]]
        );
        require(
            p[2] == uint160(token) && p[3] == PoseidonT3.hash([uint256(1111573575), p[2]])
                && p[4] == uint160(msg.sender) && p[5] == block.chainid
        );
        (uint256[2] memory a, uint256[2][2] memory b, uint256[2] memory c) =
            abi.decode(proof, (uint256[2], uint256[2][2], uint256[2]));
        require(badgeVerifier.verifyProof(a, b, c, p));
        claimed[p[0]] = true;
        emit Badge(p[0], msg.sender);
    }
}

contract LaneValidatorV2 is IOpenFourPresetValidator {
    Registry public immutable registry;
    Router public immutable router;
    uint256 public immutable presetId;
    bytes32 public immutable pin;
    address public immutable governor;
    address public immutable quote;

    constructor(Registry r, Router f, T.Preset memory p, address asset, address gov) {
        registry = r;
        router = f;
        presetId = p.id;
        quote = asset;
        governor = gov;
        require(p.id != 0 && asset != address(0) && gov.code.length != 0);
        require(
            p.tradeModuleId == keccak256("module.trade.clean_lane_v2")
                && p.customDataId == keccak256("module.data.clean_lane_v2")
        );
        pin = fingerprint(r, p);
    }

    function fingerprint(Registry r, T.Preset memory p) private view returns (bytes32) {
        bytes32[6] memory keys =
            [p.tokenModuleId, p.vaultModuleId, p.curveModuleId, p.tradeModuleId, p.migrateModuleId, p.customDataId];
        address[6] memory impl;
        for (uint256 i; i < 6; i++) {
            Registry.ModuleRecord memory m = r.getModule(keys[i]);
            impl[i] = r.getModuleImplementation(keys[i]);
            require(m.active && uint256(m.kind) == i && m.beacon != address(0) && impl[i].code.length > 0);
        }
        require(p.tokenImplId != 0);
        return keccak256(abi.encode(p.tokenImplId, keys, impl));
    }

    function validate(uint256 id, T.TokenInitParams calldata x) external view {
        T.Preset memory p = registry.getPreset(id);
        require(
            id == presetId && p.id == id && p.active && p.createEnabled && p.validator == address(this)
                && fingerprint(registry, p) == pin
        );
        Policy.Trade memory t = Policy.trade(x.tradeParams);
        Policy.Data memory d = Policy.data(x.customDataParams);
        require(
            d.curator == governor && d.supply == x.maxSupply && x.quoteAsset == quote && x.saleAmount >= 1e5 ether
                && x.saleAmount <= 1e11 ether && x.saleAmount < x.maxSupply && x.raiseAmount >= 0.1 ether
        );
        (uint16 a, uint16 b,,, uint8 tiers,,,,,,) = router.feeConfig();
        require(uint256(a) + b == 100 && tiers > 0 && !PresetFees(address(router)).presetFeeConfig(id).active);
        if (t.mode == 1) require(RootSource(governor).root() != 0);
    }
}
