// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./Support.sol";

contract CleanLaneTest is Support {
    using InternalLeanIMT for LeanIMTData;
    LeanIMTData clean;
    uint16 dev = 50;

    function feeRouter() external view returns (address) {
        return address(this);
    }

    function feeConfig() external view returns (Router.FeeConfig memory x) {
        x.protocolFeeBps = 50;
        x.developerFeePoolBps = dev;
    }

    fallback(bytes calldata input) external returns (bytes memory) {
        require(bytes4(input) == IOpenFourCore.tokens.selector);
        T.RuntimeConfig memory r;
        r.maxSupply = 1000000 ether;
        r.customData = address(data);
        r.name = "Demo";
        r.symbol = "D";
        bytes memory buf = abi.encode(r);
        assembly ("memory-safe") {
            let len := mload(buf)
            return(add(buf, 64), sub(len, 32))
        }
    }

    function setUp() public {
        vm.chainId(97);
        token = address(0x1234);
        load(vm.parseJsonBytes(vm.readFile("test/fixtures/proofs.json"), ".packed"));
        data = new CleanLaneCustomData(address(this), address(0), new CleanLaneVerifier(), new CleanLaneBadgeVerifier());
        trade = new CleanLaneTradeModule(address(this), address(0));
        data.init(token, address(this), abi.encode(1000000 ether, address(this), address(0xdead), f.root, 2, 7), "1");
        trade.init(token, address(this), "", "1");
    }

    function ctx() internal view returns (T.TradeContext memory x) {
        x.token = token;
        x.isBuy = true;
        x.trader = f.a;
        x.amount = 6000 ether;
        x.blockNumber = data.launchBlock();
        x.proof = f.pa;
    }

    function fee(T.TradeContext memory x) internal view returns (uint256) {
        T.TradeResult memory result = trade.evaluate(x);
        require(result.allowed && result.fees.length <= 1);
        return result.fees.length == 0 ? 0 : result.fees[0].bps;
    }

    function fill(T.TradeContext memory x, uint256 amount) internal {
        data.afterHook(T.TradeHookContext(token, x.trader, x.amount, amount, x.isBuy, 0, x.blockNumber, 0, 0, x.proof));
    }

    function testRootAndCircuit() external {
        for (uint256 i; i < f.leaves.length; i++) {
            clean._insert(f.leaves[i]);
        }
        require(clean._root() == f.root && fee(ctx()) == 0);
    }

    function testLadder() external view {
        uint256[8] memory bps = [uint256(9900), 4900, 2400, 1400, 900, 400, 0, 0];
        for (uint256 i; i < 8; i++) {
            T.TradeContext memory x = ctx();
            x.blockNumber += i;
            require(fee(x) == 0);
            x.proof = "";
            require(fee(x) == bps[i]);
        }
    }

    function testDynamicBase() external {
        dev = 75;
        T.TradeContext memory x = ctx();
        x.proof = "";
        require(fee(x) == 9875);
    }

    function testCopiedTrader() external view {
        T.TradeContext memory x = ctx();
        x.trader = f.b;
        require(fee(x) == 9900);
    }

    function testToken() external view {
        T.TradeContext memory x = ctx();
        x.token = f.b;
        require(fee(x) == 9900);
    }

    function testAmount() external view {
        T.TradeContext memory x = ctx();
        x.amount++;
        require(fee(x) == 9900);
    }

    function testChain() external {
        vm.chainId(98);
        require(fee(ctx()) == 9900);
    }

    function testForgery() external view {
        T.TradeContext memory x = ctx();
        x.proof[4] ^= 0xff;
        require(fee(x) == 9900);
    }

    function testRecentAndStale() external {
        data.rotate(2);
        require(fee(ctx()) == 0);
        data.rotate(3);
        require(fee(ctx()) == 9900);
    }

    function testSells() external {
        T.TradeContext memory x = ctx();
        x.isBuy = false;
        fill(x, x.amount);
        x.proof = "";
        require(fee(x) == 0 && data.earlyBuyersRoot() == 0);
    }

    function testCap() external {
        T.TradeContext memory x = ctx();
        fill(x, x.amount);
        require(fee(x) == 9900);
        x.proof = f.pb;
        x.trader = f.b;
        x.amount = 4000 ether;
        require(fee(x) == 0);
        fill(x, x.amount);
        x.proof = f.pc;
        x.trader = f.c;
        x.amount = 1 ether;
        require(fee(x) == 9900);
        fill(x, x.amount);
        require(data.nullifierSpent(data.earlyBuyersRoot()) == data.cap());
    }

    function testBadge() external {
        fill(ctx(), 6000 ether);
        vm.roll(data.unlock());
        claim(f.c);
        address who = f.c;
        vm.expectRevert();
        this.retry(who);
    }

    function retry(address who) external {
        claim(who);
    }

    function testBadgeBinding() external {
        fill(ctx(), 6000 ether);
        vm.roll(data.unlock());
        vm.expectRevert();
        this.retry(f.a);
    }

    function testPreGraduation() external {
        fill(ctx(), 6000 ether);
        vm.expectRevert();
        this.retry(f.c);
    }

    function testAccess() external {
        vm.expectRevert();
        vm.prank(f.a);
        data.rotate(4);
        vm.expectRevert();
        vm.prank(f.b);
        data.init(token, address(this), "", "");
        T.TradeHookContext memory h;
        vm.expectRevert();
        vm.prank(f.a);
        data.afterHook(h);
        T.MigrateHookContext memory m;
        vm.expectRevert();
        vm.prank(f.c);
        data.onMigrate(m);
    }

    function testFuzzLadder(uint64 seed) external view {
        uint256 i = seed % 32;
        uint256[7] memory total = [uint256(10000), 5000, 2500, 1500, 1000, 500, 100];
        T.TradeContext memory x = ctx();
        x.proof = "";
        x.blockNumber += i;
        uint256 value = fee(x);
        x.blockNumber++;
        require(value <= 9900 && value + 100 == total[i > 6 ? 6 : i] && value >= fee(x));
    }

    function testFuzzMalformed(bytes memory raw) external view {
        T.TradeContext memory x = ctx();
        x.proof = raw;
        require(fee(x) == 9900);
        x.proof = new bytes(480);
        require(fee(x) == 9900);
    }

    function testFuzzCumulative(uint96 seed) external {
        uint256 first = 1 + uint256(seed) % (6000 ether);
        T.TradeContext memory x = ctx();
        fill(x, first);
        uint256 n = data.earlyBuyersRoot();
        require(data.nullifierSpent(n) == first);
        x.trader = f.b;
        x.proof = f.pb;
        x.amount = 4000 ether;
        for (uint256 i; i < 4; i++) {
            uint256 beforeSpend = data.nullifierSpent(n);
            bool allowed = fee(x) == 0;
            fill(x, x.amount);
            require(
                data.nullifierSpent(n) == beforeSpend + (allowed ? x.amount : 0) && data.nullifierSpent(n) <= data.cap()
            );
        }
    }
}
