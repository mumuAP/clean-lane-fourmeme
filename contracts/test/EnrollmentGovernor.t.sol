// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./Support.sol";
import "../src/v2/CleanSetGovernor.sol";

interface TimeVM {
    function warp(uint256) external;
}

/// Local-only rehearsal: a screened enrollment list still needs 2 of 3 approvals and the delay.
contract EnrollmentGovernorTest is Support {
    CleanSetGovernor g;
    CleanSetGovernor.Set current;
    CleanSetGovernor.Set enrolled;

    function setUp() external {
        address[] memory list = new address[](3);
        list[0] = address(this);
        list[1] = address(2);
        list[2] = address(3);
        current = CleanSetGovernor.Set(11, keccak256("demo-16"), 16, 2);
        enrolled = CleanSetGovernor.Set(12, keccak256("enrolled-18"), 18, 3);
        g = new CleanSetGovernor(list, 2, 60, 120, 8, current);
    }

    function testEnrollmentListNeedsQuorumAndDelay() external {
        g.propose(enrolled);
        vm.expectRevert();
        g.activate(1);
        vm.prank(address(2));
        g.vote(1);
        vm.expectRevert();
        g.activate(1);
        TimeVM(address(vm)).warp(g.eta());
        g.activate(1);
        (uint256 root, bytes32 digest, uint32 count, uint32 policy) = g.current();
        require(root == 12 && digest == keccak256("enrolled-18") && count == 18 && policy == 3);
    }

    function testOneSignerCannotActivateEnrollment() external {
        g.propose(enrolled);
        vm.expectRevert();
        g.activate(1);
        TimeVM(address(vm)).warp(block.timestamp + 120);
        vm.expectRevert();
        g.activate(1);
        (uint256 root,, uint32 count, uint32 policy) = g.current();
        require(root == 11 && count == 16 && policy == 2);
    }
}
