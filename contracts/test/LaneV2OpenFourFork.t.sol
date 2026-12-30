// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./Support.sol";
import "./CleanLaneOpenFourFork.t.sol";
import "../src/v2/LaneV2.sol";

interface StockQuote {
    function symbol() external view returns (string memory);
    function decimals() external view returns (uint8);
}

contract LaneV2OpenFourFork is Support {
    uint256 public root;
    IOpenFourCore constant C = IOpenFourCore(0xd6DAC7815A3B007822E0829bcDB3f193041285Db);
    address constant R = 0xE5014c0616e528B0ABF7CC120A58032c1FbE7060;
    address constant F = 0x5BEA99298A6E731897ef2516EafC1f0289e0cc87;
    address constant D = 0x8B67c37f17856B13Ff86A33Cc5386bC0A589D37B;
    event log_named_uint(string key, uint256 val);
    event log(string val);

    function module(uint8 kind, address implementation, string memory name) internal returns (bytes32 id) {
        id = keccak256(bytes(name));
        vm.prank(Admin(R).owner());
        Admin(R)
            .upsertModule(id, implementation, kind, T.ModuleMetadata(id, "1.0.0", name, name, address(this), 0), true);
    }

    function launch() internal {
        require(block.chainid == 97 && address(C.registry()) == R && address(C.feeRouter()) == F);
        (bool ok, bytes memory result) = F.staticcall(abi.encodeCall(Router.feeConfig, ()));
        require(ok);
        Router.FeeConfig memory fee = abi.decode(result, (Router.FeeConfig));
        emit log_named_uint("Original maxTaxBps", fee.maxTaxBps);
        require(fee.protocolFeeBps + fee.developerFeePoolBps == 100);
        require(fee.maxTaxBps == 1000);
        uint256 key = vm.randomUint(1, type(uint128).max);
        address signer = vm.addr(key);
        vm.prank(Admin(address(C)).owner());
        Admin(address(C)).setSigner(signer);
        T.Preset memory p = C.registry().getPreset(1778027615722);
        p.id = uint256(keccak256("clean.lane.v2"));
        p.name = "Clean Lane";

        p.author = address(this);

        p.tradeModuleId = module(3, address(new LaneTradeV2(address(C), D)), "module.trade.clean_lane_v2");
        p.customDataId = module(
            5,
            address(new LaneDataV2(address(C), D, new CleanLaneVerifier(), new CleanLaneBadgeVerifier())),
            "module.data.clean_lane_v2"
        );
        p.validator = address(new LaneValidatorV2(C.registry(), C.feeRouter(), p, C.wrappedNative(), address(this)));
        vm.prank(Admin(R).owner());
        Admin(R).upsertPreset(p);
        T.TokenInitParams memory params;
        params.name = "Clean Lane";
        params.symbol = "LANE";
        params.maxSupply = 1000000 ether;
        params.saleAmount = 800000 ether;
        params.raiseAmount = 80 ether;
        params.quoteAsset = C.wrappedNative();
        params.tradeParams = abi.encode(0, 3600);
        params.customDataParams = abi.encode(params.maxSupply, address(this), address(0xdead), 3);
        bytes memory args =
            abi.encode(T.CreateTokenArgs(block.number, p.id, block.timestamp + 3600, 0, 0, false, address(0), params));
        bytes32 digest =
            keccak256(abi.encodePacked("createOpenFourToken", block.chainid, address(this), keccak256(args)));
        (uint8 v, bytes32 r, bytes32 s) =
            vm.sign(key, keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", digest)));
        token = C.createToken(args, abi.encodePacked(r, s, v));
    }

    function buy(address trader, uint256 amount, bytes memory proof, uint256 expected) internal {
        vm.deal(trader, 10 ether);
        vm.recordLogs();
        vm.prank(trader);
        C.buy{value: 1 ether}(token, amount, 1 ether, 0, proof);
        VM.Log[] memory logs = vm.getRecordedLogs();
        for (uint256 i; i < logs.length; i++) {
            if (logs[i].emitter == address(C) && logs[i].topics[0] == IOpenFourCore.TradeExecuted.selector) {
                uint256[15] memory x = abi.decode(logs[i].data, (uint256[15]));
                uint256 fee = x[6] - x[5];
                uint256 bps = (fee * 10000 + x[5] / 2) / x[5];
                emit log_named_uint("Buyer fee bps", bps);
                require(
                    bps == expected && x[12] == 0 && x[4] == amount && 10 ether - trader.balance == x[6],
                    "fee or execution"
                );
                return;
            }
        }
        revert("no trade event");
    }

    function testFork() external {
        string memory rpc = vm.envOr("LANE_RPC", string(""));
        if (bytes(rpc).length == 0) {
            emit log("No RPC selected. Run npm run test:fork");
            vm.skip(true);
            return;
        }
        vm.createSelectFork(rpc);
        // Verify the synthetic scenario's quote denomination only. No SIH migration is simulated.
        StockQuote quote = StockQuote(0xB179cBFdE44a9960Dd6C88bC3D163d36C65ae7C9);
        require(keccak256(bytes(quote.symbol())) == keccak256("BNC4") && quote.decimals() == 18);
        emit log("Chain 97 quote metadata checked: BNC4, 18 decimals");
        emit log_named_uint("BSC Testnet fork", block.number);
        launch();
        string[] memory cmd = new string[](3);
        cmd[0] = "node";
        cmd[1] = "../scripts/gen-fixtures.mjs";
        cmd[2] = vm.toString(token);
        load(vm.ffi(cmd));

        root = f.root;
        buy(address(0xb07), 1 ether, "", 1100);
        vm.deal(f.a, 2 ether);
        vm.startPrank(f.a);
        vm.expectRevert();
        C.buyByBudget{value: 0.001 ether}(token, 0.001 ether, 0, 0, f.pa);
        vm.stopPrank();
        buy(f.a, 6000 ether, f.pa, 100);
        buy(f.b, 4000 ether, f.pb, 100);
        vm.deal(f.c, 2 ether);
        vm.startPrank(f.c);
        vm.expectRevert();
        C.buy{value: 1 ether}(token, 1 ether, 1 ether, 0, f.pc);
        // Budget search cannot substitute a different amount for a bound proof.
        vm.expectRevert();
        C.buyByBudget{value: 0.001 ether}(token, 0.001 ether, 0, 0, f.pc);
        C.buyByBudget{value: 0.001 ether}(token, 0.001 ether, 0, 0, "");
        vm.stopPrank();
        (,,, uint16 ceiling,,,,,,,) = C.feeRouter().feeConfig();
        require(ceiling == 1000);
    }
    receive() external payable {}
}
