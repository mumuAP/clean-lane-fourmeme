// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./Support.sol";
import "../src/IndependentLaneLab.sol";

contract IndependentLaneLabTest is Support {
    IndependentLaneLab lab;

    function setUp() external {
        vm.chainId(97);
        load(vm.parseJsonBytes(vm.readFile("test/fixtures/proofs.json"), ".packed"));
        lab = new IndependentLaneLab(address(0x1234));
        CleanLaneVerifier v = new CleanLaneVerifier();
        data = new CleanLaneCustomData(address(lab), address(0), v, new CleanLaneBadgeVerifier());
        trade = new CleanLaneTradeModule(address(lab), address(0));
        lab.configure(trade, data, v, f.root, f.leaves[1]);
    }

    function testThreeDecisions() external {
        lab.demonstrate(f.pa);
        vm.roll(block.number + 90);
        lab.demonstrate(f.pb);
        lab.demonstrate(f.pc);
        require(
            lab.phase() == 3 && data.cap() == 9000 ether && data.cleanSetRoot() == f.leaves[1]
                && data.nullifierSpent(lab.tradingId()) == 6000 ether
        );
        vm.expectRevert();
        lab.demonstrate(f.pc);
    }

    function testNoOtherChain() external {
        vm.chainId(98);
        vm.expectRevert();
        new IndependentLaneLab(address(0));
    }

    function testWrongOrder() external {
        vm.expectRevert();
        lab.demonstrate(f.pb);
    }

    function testOperatorOnly() external {
        vm.expectRevert();
        vm.prank(f.b);
        lab.demonstrate(f.pa);
    }
}
