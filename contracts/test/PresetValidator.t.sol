// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./Support.sol";
import "../src/CleanLanePresetValidator.sol";

contract PresetValidatorTest {
    VM constant vm = VM(address(uint160(uint256(keccak256("hevm cheat code")))));
    T.Preset p;
    T.TokenInitParams x;
    CleanLanePresetValidator validator;
    uint16 tax = 9900;
    uint8 tiers = 1;
    uint16 dev = 50;
    bool overridden;
    uint256 badKind;

    function getPreset(uint256) external view returns (T.Preset memory) {
        return p;
    }

    function getModule(bytes32 k) external view returns (Registry.ModuleRecord memory m) {
        m.active = true;
        m.beacon = address(this);
        m.kind = Registry.ModuleKind(uint256(k) == badKind ? uint256(k) % 6 : (uint256(k) - 1) % 6);
    }

    function getModuleImplementation(bytes32) external view returns (address) {
        return address(this);
    }

    function feeConfig() external view returns (Router.FeeConfig memory f) {
        f.protocolFeeBps = 50;
        f.developerFeePoolBps = dev;
        f.maxProtocolDevFeeBps = 100;
        f.maxTaxBps = tax;
        f.maxTaxTiers = tiers;
    }

    function presetFeeConfig(uint256) external view returns (Router.OverriddenFeeConfig memory f) {
        f.active = overridden;
    }

    function setUp() external {
        p = T.Preset(
            77,
            "Stock Meme",
            "4STOCK",
            "1",
            true,
            true,
            address(0),
            bytes32(uint256(1)),
            bytes32(uint256(2)),
            bytes32(uint256(3)),
            bytes32(uint256(4)),
            bytes32(uint256(5)),
            bytes32(uint256(7)),
            bytes32(uint256(6)),
            address(this)
        );
        validator = new CleanLanePresetValidator(Registry(address(this)), Router(address(this)), p, address(this));
        p.validator = address(validator);
        x.quoteAsset = address(this);
        x.maxSupply = 1000000 ether;
        x.saleAmount = 800000 ether;
        x.raiseAmount = 80 ether;
        x.customDataParams = abi.encode(x.maxSupply, address(this), address(this), 123, 2, 6);
    }

    function reject() internal {
        vm.expectRevert();
        validator.validate(77, x);
    }

    function testCeilings() external {
        tax = 1000;
        reject();
        tax = 9899;
        reject();
        tax = 9900;
        validator.validate(77, x);
        tax = 10000;
        validator.validate(77, x);
        tax = 10001;
        reject();
    }

    function testEverySlot() external {
        for (uint256 i = 1; i <= 6; i++) {
            badKind = i;
            reject();
        }
    }

    function testChangedIdSameKind() external {
        p.tradeModuleId = bytes32(uint256(10));
        reject();
    }

    function testMissingData() external {
        p.customDataId = 0;
        reject();
    }

    function testWrongPreset() external {
        vm.expectRevert();
        validator.validate(78, x);
        p.createEnabled = false;
        reject();
    }

    function testFeeDrift() external {
        tiers = 0;
        reject();
        tiers = 1;
        dev = 51;
        reject();
        dev = 50;
        overridden = true;
        reject();
    }

    function testSupplyMismatch() external {
        x.maxSupply++;
        reject();
    }

    function testInvalidRoot() external {
        x.customDataParams = abi.encode(x.maxSupply, address(this), address(this), 0, 1, 6);
        reject();
    }

    function testMalformedParams() external {
        x.customDataParams = hex"aa";
        reject();
    }
}
