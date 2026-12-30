// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./Support.sol";
import "../src/v2/LaneV2.sol";

interface Clock {
    function warp(uint256) external;
}

contract LaneV2Test is Support {
    LaneDataV2 d;
    LaneTradeV2 t;
    uint256 public root;
    uint16 limit = 1000;
    T.Preset p;
    T.TokenInitParams params;
    LaneValidatorV2 validator;

    function getPreset(uint256) external view returns (T.Preset memory) {
        return p;
    }

    function getModuleImplementation(bytes32) external view returns (address) {
        return address(this);
    }

    function getModule(bytes32 k) external view returns (Registry.ModuleRecord memory m) {
        m.active = true;
        m.beacon = address(this);
        m.kind = Registry.ModuleKind(k == p.tradeModuleId ? 3 : k == p.customDataId ? 5 : uint256(k) - 1);
    }

    function feeRouter() external view returns (address) {
        return address(this);
    }

    function feeConfig() external view returns (Router.FeeConfig memory cfg) {
        cfg.protocolFeeBps = 50;
        cfg.developerFeePoolBps = 50;
        cfg.maxTaxBps = limit;
        cfg.maxTaxTiers = 1;
    }

    function presetFeeConfig(uint256) external pure returns (Router.OverriddenFeeConfig memory o) {
        return o;
    }

    fallback(bytes calldata) external returns (bytes memory) {
        T.RuntimeConfig memory r;
        r.tradeModule = address(t);
        r.customData = address(d);
        r.maxSupply = 1e6 ether;
        bytes memory x = abi.encode(r);
        assembly ("memory-safe") { return(add(x, 64), sub(mload(x), 32)) }
    }

    function setUp() public {
        vm.chainId(97);
        token = address(0x1234);
        load(vm.parseJsonBytes(vm.readFile("test/fixtures/proofs.json"), ".packed"));
        root = f.root;
        t = new LaneTradeV2(address(this), address(0));
        d = new LaneDataV2(address(this), address(0), new CleanLaneVerifier(), new CleanLaneBadgeVerifier());
        params.maxSupply = 1e6 ether;
        params.saleAmount = 8e5 ether;
        params.raiseAmount = 0.1 ether;
        params.quoteAsset = address(this);
        params.tradeParams = abi.encode(0, 600);
        params.customDataParams = abi.encode(params.maxSupply, address(this), address(1), 3);
        t.init(token, address(this), params.tradeParams, "2");
        d.init(token, address(this), params.customDataParams, "2");
        p = T.Preset(
            33,
            "Clean",
            "Test",
            "2",
            true,
            true,
            address(0),
            bytes32(uint256(1)),
            bytes32(uint256(2)),
            bytes32(uint256(3)),
            keccak256("module.trade.clean_lane_v2"),
            bytes32(uint256(5)),
            bytes32(uint256(7)),
            keccak256("module.data.clean_lane_v2"),
            address(this)
        );
        validator = new LaneValidatorV2(Registry(address(this)), Router(address(this)), p, address(this), address(this));
        p.validator = address(validator);
    }

    function ctx() internal view returns (T.TradeContext memory x) {
        x.isBuy = true;
        x.amount = 6000 ether;
        x.trader = f.a;
        x.proof = f.pa;
        x.token = token;
    }

    function hook(uint256 amount) internal view returns (T.TradeHookContext memory) {
        return T.TradeHookContext(token, f.a, 6000 ether, amount, true, 0, 0, 0, 0, f.pa);
    }

    function testInitAndSchema() external {
        require(
            keccak256(t.getInitParams()) == keccak256(params.tradeParams)
                && keccak256(d.getInitParams()) == keccak256(params.customDataParams)
        );
        require(t.moduleEncodeSchema().params.length == 2 && d.moduleEncodeSchema().params.length == 4);
        require(
            abi.decode(t.getInitParams(), (Policy.Trade)).duration == 600
                && abi.decode(d.getInitParams(), (Policy.Data)).supply == params.maxSupply
        );
        vm.expectRevert();
        t.init(token, address(this), params.tradeParams, "2");
        vm.expectRevert();
        d.init(token, address(this), params.customDataParams, "2");
    }

    function testUnauthorizedAndToken() external {
        T.TradeHookContext memory h = hook(1);
        vm.prank(address(2));
        vm.expectRevert();
        d.afterHook(h);
        h.token = address(2);
        vm.expectRevert();
        d.afterHook(h);
        T.TradeContext memory x = ctx();
        x.token = address(2);
        require(!t.evaluate(x).allowed);
    }

    function testAccessAndExit() external {
        t = new LaneTradeV2(address(this), address(0));
        t.init(token, address(this), abi.encode(1, 60), "2");
        T.TradeContext memory x = ctx();
        require(t.evaluate(x).allowed);
        x.proof = "";
        require(!t.evaluate(x).allowed);
        x.isBuy = false;
        require(t.evaluate(x).allowed);
        x.isBuy = true;
        Clock(address(vm)).warp(t.end());
        require(t.evaluate(x).allowed);
    }

    function testBadProof() external view {
        T.TradeContext memory x = ctx();
        x.amount--;
        T.TradeResult memory r = t.evaluate(x);
        require(!r.allowed && bytes4(r.revertData) == LaneTradeV2.InvalidProofOrQuota.selector);
    }

    function testSmallBadgeSet() external {
        d.afterHook(hook(1));
        Clock(address(vm)).warp(t.end());
        (uint256[2] memory a, uint256[2][2] memory b, uint256[2] memory c, uint256[6] memory sig) =
            abi.decode(f.badge, (uint256[2], uint256[2][2], uint256[2], uint256[6]));
        vm.prank(f.c);
        vm.expectRevert();
        d.claimBadge(abi.encode(a, b, c), sig);
    }

    function testValidatorBounds() external {
        validator.validate(33, params);
        params.tradeParams = abi.encode(1, 45 days);
        validator.validate(33, params);
        params.tradeParams = abi.encode(0, 59);
        vm.expectRevert();
        validator.validate(33, params);
        params.tradeParams = abi.encode(1, 45 days + 1);
        vm.expectRevert();
        validator.validate(33, params);
        params.tradeParams = abi.encode(2, 600);
        vm.expectRevert();
        validator.validate(33, params);
        params.tradeParams = abi.encode(0, 600);
        params.customDataParams = abi.encode(params.maxSupply, address(this), address(1), 2);
        vm.expectRevert();
        validator.validate(33, params);
    }

    function testFuzzSurcharge(uint16 bps, uint32 when_) external {
        limit = bps % 1001;
        Clock(address(vm)).warp(block.timestamp + when_ % 601);
        T.TradeContext memory x = ctx();
        x.proof = "";
        T.TradeResult memory r = t.evaluate(x);
        require(r.allowed && (r.fees.length == 0 || r.fees[0].bps <= limit));
    }

    function testFuzzCap(uint96 amount) external {
        d.afterHook(hook(1 + amount % (6000 ether)));
        if (t.evaluate(ctx()).allowed) d.afterHook(hook(6000 ether));
        checkCap();
    }

    function targetContracts() external view returns (address[] memory a) {
        a = new address[](1);
        a[0] = address(this);
    }

    function targetSelectors() external view returns (Selector[] memory sel) {
        sel = new Selector[](1);
        bytes4[] memory ids = new bytes4[](1);
        ids[0] = this.fill.selector;
        sel[0] = Selector(address(this), ids);
    }

    struct Selector {
        address addr;
        bytes4[] selectors;
    }

    function fill(uint96 amount, bool second) external {
        uint256 requested = second ? 4000 ether : 6000 ether;
        T.TradeHookContext memory h = hook(1 + amount % requested);
        if (second) {
            h.trader = f.b;
            h.proof = f.pb;
            h.requestedAmount = requested;
        }
        if (d.eligible(h.trader, requested, h.proof) != 0) d.afterHook(h);
    }

    function invariantDiscountCap() external view {
        checkCap();
    }

    function checkCap() public view {
        require(d.nullifierSpent(d.earlyBuyersRoot()) <= d.cap());
    }
}
