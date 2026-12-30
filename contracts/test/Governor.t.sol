// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./Support.sol";
import "../src/v2/CleanSetGovernor.sol";

interface TimeVM {
    function warp(uint256) external;
}

contract GovernorTest is Support {
    CleanSetGovernor g;
    CleanSetGovernor.Set s;

    function setUp() external {
        address[] memory list = new address[](3);
        list[0] = address(this);
        list[1] = address(2);
        list[2] = address(3);
        s = CleanSetGovernor.Set(1, keccak256("members"), 9, 1);
        g = new CleanSetGovernor(list, 2, 60, 120, 8, s);
        s.root = 2;
    }

    function testNoQuorum() external {
        g.propose(s);
        vm.expectRevert();
        g.activate(1);
        vm.expectRevert();
        g.vote(1);
        vm.expectRevert();
        g.propose(s);
    }

    function testQueue() external {
        g.propose(s);
        vm.prank(address(2));
        g.vote(1);
        vm.expectRevert();
        g.activate(1);
        TimeVM(address(vm)).warp(block.timestamp + 61);
        vm.expectRevert();
        g.activate(1);
        TimeVM(address(vm)).warp(g.eta());
        g.activate(1);
        require(g.root() == 2 && g.eta() == 0);
    }

    function testCancelReplay() external {
        g.propose(s);
        vm.prank(address(2));
        g.vote(1);
        g.cancel(1);
        g.propose(s);
        vm.expectRevert();
        g.vote(1);
        vm.expectRevert();
        g.activate(1);
    }

    function testSmall() external {
        s.count = 7;
        vm.expectRevert();
        g.propose(s);
    }

    function testUnauthorized() external {
        vm.prank(address(4));
        vm.expectRevert();
        g.propose(s);
    }
}
