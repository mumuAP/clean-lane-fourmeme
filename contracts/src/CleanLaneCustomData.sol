// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {OpenFourTypes as T} from "openfour/libraries/OpenFourTypes.sol";
import {IOpenFourCustomDataModule} from "openfour/interfaces/IOpenFourCustomDataModule.sol";
import {InternalLeanIMT, LeanIMTData} from "@zk-kit/lean-imt.sol/InternalLeanIMT.sol";
import {PoseidonT3} from "poseidon-solidity/PoseidonT3.sol";
import {CleanLaneVerifier} from "./CleanLaneVerifier.sol";
import {CleanLaneBadgeVerifier} from "./CleanLaneBadgeVerifier.sol";

abstract contract Bound {
    address public immutable core;
    address immutable deployer;
    address public token;
    string internal version;

    constructor(address c, address d) {
        require(c != address(0));
        core = c;
        deployer = d;
    }

    function bind(address t, address c, string calldata v) internal {
        require(
            (msg.sender == core || msg.sender == deployer) && c == core && token == address(0) && t != address(0),
            "init"
        );
        token = t;
        version = v;
    }
}

contract CleanLaneCustomData is Bound, IOpenFourCustomDataModule {
    using InternalLeanIMT for LeanIMTData;
    CleanLaneVerifier immutable verifier;
    CleanLaneBadgeVerifier immutable badgeVerifier;
    uint256 public launchBlock;
    uint256 public cap;
    uint256 public unlock;
    uint256 public history;
    uint256 public revision;
    uint256 public cleanSetRoot;
    address public curator;
    address public surchargeRecipient;
    mapping(uint256 => uint256) public lastRevision;
    mapping(uint256 => uint256) public nullifierSpent;
    mapping(uint256 => bool) public claimed;
    LeanIMTData private buyers;
    event CleanSetRootUpdated(uint256 indexed revision, uint256 root);
    event Discount(address indexed token, uint256 indexed nullifierHash, uint256 amount, address trader);
    event BadgeClaimed(address indexed token, uint256 indexed badgeNullifier, address claimer);

    constructor(address c, address d, CleanLaneVerifier v, CleanLaneBadgeVerifier bv) Bound(c, d) {
        verifier = v;
        badgeVerifier = bv;
    }
    modifier onlyCore() {
        require(msg.sender == core, "core");
        _;
    }

    function descriptor() external view returns (bytes8, string memory, string memory) {
        return (bytes8(keccak256("CleanLaneData")), "CleanLaneData", version);
    }

    function init(address t, address c, bytes calldata params, string calldata v) external {
        bind(t, c, v);
        uint256 supply;
        uint256 root;
        uint256 delay;
        (supply, curator, surchargeRecipient, root, history, delay) =
            abi.decode(params, (uint256, address, address, uint256, uint256, uint256));
        require(
            supply >= 100 && curator != address(0) && surchargeRecipient != address(0) && history > 0 && history <= 32
                && delay >= 6
        );
        launchBlock = block.number;
        cap = supply / 100;
        unlock = launchBlock + delay;
        update(root);
    }

    function update(uint256 root) private {
        require(root > 0 && root < 21888242871839275222246405745257275088548364400416034343698204186575808495617);
        cleanSetRoot = root;
        lastRevision[root] = ++revision;
        emit CleanSetRootUpdated(revision, root);
    }

    function rotate(uint256 root) external {
        require(msg.sender == curator, "curator");
        update(root);
    }

    function earlyBuyersRoot() public view returns (uint256) {
        return buyers._root();
    }

    // A fixed tuple of uints has no offsets or narrow words. Exact length makes decoding total.
    function eligible(address trader, uint256 amount, bytes calldata proof) public view returns (uint256) {
        if (proof.length != 480 || amount == 0) return 0;
        (uint256[2] memory a, uint256[2][2] memory b, uint256[2] memory c, uint256[7] memory p) =
            abi.decode(proof, (uint256[2], uint256[2][2], uint256[2], uint256[7]));
        uint256 r = lastRevision[p[1]];
        if (
            r == 0 || revision - r >= history || p[2] != uint160(token) || p[3] != uint160(trader)
                || p[4] != uint160(token) || p[5] != block.chainid || p[6] != amount
                || amount > cap - nullifierSpent[p[0]]
        ) return 0;
        try verifier.verifyProof{gas: 400000}(a, b, c, p) returns (bool ok) {
            return ok ? p[0] : 0;
        }
            catch {
            return 0;
        }
    }

    function afterHook(T.TradeHookContext calldata x) external onlyCore {
        require(x.token == token);
        if (!x.isBuy || x.blockNumber >= launchBlock + 6 || x.executedAmount == 0) return;
        uint256 n = eligible(x.trader, x.requestedAmount, x.proof);
        if (n == 0) return;
        require(x.executedAmount <= x.requestedAmount);
        if (nullifierSpent[n] == 0) buyers._insert(n);
        nullifierSpent[n] += x.executedAmount;
        emit Discount(token, n, x.executedAmount, x.trader);
    }

    function onMigrate(T.MigrateHookContext calldata) external onlyCore {
        unlock = block.number;
    }

    function claimBadge(address t, bytes calldata proof, uint256[6] calldata p) external {
        require(
            block.number >= unlock && t == token && p[1] != 0 && p[1] == earlyBuyersRoot() && !claimed[p[0]],
            "badge unavailable"
        );
        require(
            p[2] == uint160(token) && p[3] == PoseidonT3.hash([uint256(1111573575), p[2]])
                && p[4] == uint160(msg.sender) && p[5] == block.chainid,
            "binding"
        );
        (uint256[2] memory a, uint256[2][2] memory b, uint256[2] memory c) =
            abi.decode(proof, (uint256[2], uint256[2][2], uint256[2]));
        require(badgeVerifier.verifyProof(a, b, c, p), "badge proof");
        claimed[p[0]] = true;
        emit BadgeClaimed(t, p[0], msg.sender);
    }
}
