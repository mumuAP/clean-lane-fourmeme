// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {OpenFourTypes as T} from "openfour/libraries/OpenFourTypes.sol";
import {IOpenFourTradeModule} from "openfour/interfaces/IOpenFourTradeModule.sol";
import {IOpenFourCore} from "openfour/interfaces/IOpenFourCore.sol";
import {CleanLaneCustomData, Bound} from "./CleanLaneCustomData.sol";

contract CleanLaneTradeModule is Bound, IOpenFourTradeModule {
    constructor(address c, address d) Bound(c, d) {}

    function descriptor() external view returns (bytes8, string memory, string memory) {
        return (bytes8(keccak256("CleanLaneTrade")), "CleanLaneTrade", version);
    }

    function init(address t, address c, bytes calldata params, string calldata v) external {
        require(params.length == 0);
        bind(t, c, v);
    }

    function getInitParams() external pure returns (bytes memory) {
        return "";
    }

    function target(uint256 i) public pure returns (uint256) {
        return i == 0 ? 10000 : i == 1 ? 5000 : i == 2 ? 2500 : i == 3 ? 1500 : i == 4 ? 1000 : i == 5 ? 500 : 100;
    }

    function evaluate(T.TradeContext calldata x) external view returns (T.TradeResult memory out) {
        out.allowed = true;
        out.maxAmount = type(uint256).max;
        out.fees = new T.FeeTier[](0);
        if (!x.isBuy) return out;
        (,,,,,, uint256 supply,,,,,,,,, address data,,,, bool nativeWall) = IOpenFourCore(core).tokens(token);
        CleanLaneCustomData d = CleanLaneCustomData(data);
        require(!nativeWall && d.cap() == supply / 100 && d.token() == token, "preset mismatch");
        uint256 start = d.launchBlock();
        uint256 i = x.blockNumber > start ? x.blockNumber - start : 0;
        (uint16 protocol, uint16 developer,,,,,,,,,) = IOpenFourCore(core).feeRouter().feeConfig();
        uint256 base = uint256(protocol) + developer;
        uint256 goal = target(i);
        if (base >= goal || (i < 6 && x.token == token && d.eligible(x.trader, x.amount, x.proof) != 0)) return out;
        out.fees = new T.FeeTier[](1);
        out.fees[0] = T.FeeTier(d.surchargeRecipient(), uint16(goal - base));
    }
}
