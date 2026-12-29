// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {IOpenFourPresetValidator} from "openfour/interfaces/IOpenFourPresetValidator.sol";
import {IOpenFourRegistry as Registry} from "openfour/interfaces/IOpenFourRegistry.sol";
import {IOpenFourFeeRouter as Router} from "openfour/interfaces/IOpenFourFeeRouter.sol";
import {OpenFourTypes as T} from "openfour/libraries/OpenFourTypes.sol";

// This getter's flat static tuple is ABI-compatible with OverriddenFeeConfig.
// See the upstream developer/fork-deploy ABI.
interface PresetFees {
    function presetFeeConfig(uint256 id) external view returns (Router.OverriddenFeeConfig memory);
}

contract CleanLanePresetValidator is IOpenFourPresetValidator {
    Registry public immutable registry;
    Router public immutable router;
    uint256 public immutable presetId;
    bytes32 public immutable composition;
    address public immutable quote;
    error BadSlot(uint256 slot);
    error UnsafeFees();
    error BadPreset();
    error BadParams();

    constructor(Registry r, Router f, T.Preset memory approved, address asset) {
        registry = r;
        router = f;
        presetId = approved.id;
        quote = asset;
        require(asset != address(0) && approved.id != 0);
        composition = fingerprint(r, approved);
    }

    function fingerprint(Registry r, T.Preset memory p) private view returns (bytes32) {
        bytes32[6] memory keys =
            [p.tokenModuleId, p.vaultModuleId, p.curveModuleId, p.tradeModuleId, p.migrateModuleId, p.customDataId];
        address[6] memory impl;
        for (uint256 i; i < 6; i++) {
            if (keys[i] == 0) revert BadSlot(i);
            Registry.ModuleRecord memory m = r.getModule(keys[i]);
            impl[i] = r.getModuleImplementation(keys[i]);
            if (!m.active || uint256(m.kind) != i || m.beacon == address(0) || impl[i].code.length == 0) revert BadSlot(i);
        }
        if (p.tokenImplId == 0) revert BadPreset();
        return keccak256(abi.encode(p.tokenImplId, keys, impl));
    }

    function validate(uint256 id, T.TokenInitParams calldata x) external view {
        if (id != presetId) revert BadPreset();
        T.Preset memory p = registry.getPreset(id);
        if (
            !p.active || !p.createEnabled || p.id != id || p.validator != address(this)
                || fingerprint(registry, p) != composition
        ) {
            revert BadPreset();
        }
        (uint16 protocol, uint16 dev, uint16 baseMax, uint16 taxMax, uint8 tiers,,,,,,) = router.feeConfig();
        if (
            protocol != 50 || dev != 50 || baseMax < 100 || taxMax < 9900 || taxMax > 10000 || tiers < 1
                || PresetFees(address(router)).presetFeeConfig(id).active
        ) revert UnsafeFees();
        if (
            x.quoteAsset != quote || x.maxSupply < 100 || x.saleAmount == 0 || x.saleAmount >= x.maxSupply
                || x.raiseAmount == 0 || x.tradeParams.length != 0 || x.customDataParams.length != 192
        ) revert BadParams();
        (uint256 supply, address curator, address recipient, uint256 root, uint256 history, uint256 delay) =
            abi.decode(x.customDataParams, (uint256, address, address, uint256, uint256, uint256));
        if (
            supply != x.maxSupply || curator == address(0) || recipient == address(0) || root == 0
                || root >= 21888242871839275222246405745257275088548364400416034343698204186575808495617 || history == 0
                || history > 32 || delay < 6
        ) revert BadParams();
    }
}
