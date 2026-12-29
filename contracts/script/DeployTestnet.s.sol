// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "../src/IndependentLaneLab.sol";

interface ScriptVM {
    function startBroadcast() external;
    function stopBroadcast() external;
    function envBytes(string calldata) external view returns (bytes memory);
}

contract DeployTestnet {
    ScriptVM constant vm = ScriptVM(address(uint160(uint256(keccak256("hevm cheat code")))));

    function run() external returns (IndependentLaneLab lab) {
        require(block.chainid == 97, "chain 97 only");
        vm.startBroadcast();
        lab = new IndependentLaneLab(address(0));
        CleanLaneVerifier v = new CleanLaneVerifier();
        CleanLaneBadgeVerifier badge = new CleanLaneBadgeVerifier();
        CleanLaneTradeModule trade = new CleanLaneTradeModule(address(lab), address(0));
        CleanLaneCustomData data = new CleanLaneCustomData(address(lab), address(0), v, badge);
        vm.stopBroadcast();
        return lab;
    }

    function exercise(
        IndependentLaneLab lab,
        CleanLaneTradeModule trade,
        CleanLaneCustomData data,
        CleanLaneVerifier verifier,
        uint256 root,
        uint256 nextRoot
    ) external {
        require(block.chainid == 97);
        vm.startBroadcast();
        lab.configure(trade, data, verifier, root, nextRoot);
        lab.demonstrate(vm.envBytes("LANE_PROOF_A"));
        lab.demonstrate(vm.envBytes("LANE_PROOF_B"));
        lab.demonstrate(vm.envBytes("LANE_PROOF_C"));
        vm.stopBroadcast();
    }
}
