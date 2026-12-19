// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./Support.sol";

interface Admin {
    function owner() external view returns (address);
    function setSigner(address) external;
    function setFeeConfig(Router.FeeConfig calldata) external;
    function upsertModule(bytes32, address, uint8, T.ModuleMetadata calldata, bool) external;
    function upsertPreset(T.Preset calldata) external;
}

contract CleanLaneOpenFourFork is Support {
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

    function validate(uint256 id, T.TokenInitParams calldata params) external pure {
        require(
            id == uint256(keccak256("clean.lane.v1")) && params.saleAmount < params.maxSupply && params.raiseAmount > 0
                && params.tradeParams.length == 0 && params.customDataParams.length == 192
                && abi.decode(params.customDataParams, (uint256)) == params.maxSupply,
            "launch configuration"
        );
    }

    function launch() internal {
        require(block.chainid == 97 && address(C.registry()) == R && address(C.feeRouter()) == F);
        (bool ok, bytes memory result) = F.staticcall(abi.encodeCall(Router.feeConfig, ()));
        require(ok);
        Router.FeeConfig memory fee = abi.decode(result, (Router.FeeConfig));
        emit log_named_uint("Original maxTaxBps", fee.maxTaxBps);
        require(fee.protocolFeeBps + fee.developerFeePoolBps == 100);
        fee.maxTaxBps = 10000;
        vm.prank(Admin(F).owner());
        Admin(F).setFeeConfig(fee);
        uint256 key = vm.randomUint(1, type(uint128).max);
        address signer = vm.addr(key);
        vm.prank(Admin(address(C)).owner());
        Admin(address(C)).setSigner(signer);
        T.Preset memory p = C.registry().getPreset(1778027615722);
        p.id = uint256(keccak256("clean.lane.v1"));
        p.name = "Clean Lane";
        p.validator = address(this);
        p.author = address(this);
        p.tradeModuleId = module(3, address(new CleanLaneTradeModule(address(C), D)), "CleanLaneTrade");
        p.customDataId = module(
            5,
            address(new CleanLaneCustomData(address(C), D, new CleanLaneVerifier(), new CleanLaneBadgeVerifier())),
            "CleanLaneData"
        );
        vm.prank(Admin(R).owner());
        Admin(R).upsertPreset(p);
        T.TokenInitParams memory params;
        params.name = "Clean Lane";
        params.symbol = "LANE";
        params.maxSupply = 1000000 ether;
        params.saleAmount = 800000 ether;
        params.raiseAmount = 80 ether;
        params.quoteAsset = C.wrappedNative();
        params.customDataParams =
            abi.encode(params.maxSupply, address(this), address(0xdead), uint256(1), uint256(1), uint256(7));
        bytes memory args =
            abi.encode(T.CreateTokenArgs(block.number, p.id, block.timestamp + 3600, 0, 0, false, address(0), params));
        bytes32 digest =
            keccak256(abi.encodePacked("createOpenFourToken", block.chainid, address(this), keccak256(args)));
        (uint8 v, bytes32 r, bytes32 s) =
            vm.sign(key, keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", digest)));
        token = C.createToken(args, abi.encodePacked(r, s, v));
        (,,,,,,,,,,,, address tm,,, address dm,,,, bool wall) = C.tokens(token);
        require(!wall);
        data = CleanLaneCustomData(dm);
        trade = CleanLaneTradeModule(tm);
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
        emit log_named_uint("BSC Testnet fork", block.number);
        launch();
        string[] memory cmd = new string[](3);
        cmd[0] = "node";
        cmd[1] = "../scripts/gen-fixtures.mjs";
        cmd[2] = vm.toString(token);
        load(vm.ffi(cmd));
        data.rotate(f.root);
        uint256 start = data.launchBlock();
        buy(address(0xb07), 1 ether, "", 10000);
        buy(f.a, 6000 ether, f.pa, 100);
        buy(f.b, 4000 ether, f.pb, 100);
        require(data.nullifierSpent(data.earlyBuyersRoot()) == 10000 ether, "cap");
        buy(f.c, 1 ether, f.pc, 10000);
        uint256[6] memory wall = [uint256(5000), 2500, 1500, 1000, 500, 100];
        for (uint256 i = 1; i <= 6; i++) {
            vm.roll(start + i);
            buy(address(0xb07), 1 ether, "", wall[i - 1]);
        }
        vm.roll(start + 7);
        claim(f.c);
        emit log("Shared cap and badge OK");
    }
    receive() external payable {}
}

