// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "../src/CleanLaneTradeModule.sol";
import "../src/CleanLaneCustomData.sol";
import {IOpenFourFeeRouter as Router} from "openfour/interfaces/IOpenFourFeeRouter.sol";

interface VM {
    struct Log {
        bytes32[] topics;
        bytes data;
        address emitter;
    }
    function recordLogs() external;
    function getRecordedLogs() external returns (Log[] memory);
    function prank(address) external;
    function startPrank(address) external;
    function stopPrank() external;
    function roll(uint256) external;
    function chainId(uint256) external;
    function deal(address, uint256) external;
    function expectRevert() external;
    function readFile(string calldata) external view returns (string memory);
    function parseJsonBytes(string calldata, string calldata) external pure returns (bytes memory);
    function envOr(string calldata, string calldata) external view returns (string memory);
    function skip(bool) external;
    function createSelectFork(string calldata) external returns (uint256);
    function randomUint(uint256, uint256) external returns (uint256);
    function addr(uint256) external returns (address);
    function sign(uint256, bytes32) external returns (uint8, bytes32, bytes32);
    function toString(address) external pure returns (string memory);
    function ffi(string[] calldata) external returns (bytes memory);
}

abstract contract Support {
    VM constant vm = VM(address(uint160(uint256(keccak256("hevm cheat code")))));

    struct Set {
        uint256 root;
        uint256[] leaves;
        address a;
        address b;
        address c;
        bytes pa;
        bytes pb;
        bytes pc;
        bytes badge;
    }
    Set internal f;
    CleanLaneCustomData internal data;
    CleanLaneTradeModule internal trade;
    address internal token;

    function load(bytes memory packed) internal {
        f = abi.decode(abi.encodePacked(uint256(32), packed), (Set));
    }

    function claim(address who) internal {
        (uint256[2] memory a, uint256[2][2] memory b, uint256[2] memory c, uint256[6] memory p) =
            abi.decode(f.badge, (uint256[2], uint256[2][2], uint256[2], uint256[6]));
        require(p[0] != data.earlyBuyersRoot());
        vm.prank(who);
        data.claimBadge(token, abi.encode(a, b, c), p);
    }
}
