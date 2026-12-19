// SPDX-License-Identifier: GPL-3.0
pragma circom 2.1.6;
include "babyjub.circom";
include "@zk-kit/binary-merkle-root.circom/src/binary-merkle-root.circom";

template CleanLaneBadge(D) {
    signal input secret, depth, index, siblings[D];
    signal input earlyBuyersRoot, token, badgeScope, claimer, chainId;
    signal output badgeNullifier;

    var order = 2736030358979909402780800718157159386076813972158567259200215660948447373041;
    component bits = Num2Bits(251);
    bits.in <== secret;
    signal inRange <== LessThan(251)([secret, order]);
    inRange === 1;
    signal zero <== IsZero()(secret);
    zero === 0;
    component depthBits = Num2Bits(5);
    depthBits.in <== depth;
    signal validDepth <== LessEqThan(5)([depth,D]);
    validDepth === 1;

    signal leaf <== Poseidon(2)([token, secret]);
    signal domain <== Poseidon(2)([1111573575, token]);
    badgeScope === domain;
    badgeNullifier <== Poseidon(2)([badgeScope, secret]);
    signal root <== BinaryMerkleRoot(D)(leaf, depth, index, siblings);
    root === earlyBuyersRoot;
    signal bind_earlyBuyersRoot <== earlyBuyersRoot * earlyBuyersRoot;
    signal bind_token <== token * token;
    signal bind_badgeScope <== badgeScope * badgeScope;
    signal bind_claimer <== claimer * claimer;
    signal bind_chainId <== chainId * chainId;
}
component main {public [earlyBuyersRoot, token, badgeScope, claimer, chainId]} = CleanLaneBadge(20);
