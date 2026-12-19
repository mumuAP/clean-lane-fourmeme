// SPDX-License-Identifier: GPL-3.0
pragma circom 2.1.6;
include "babyjub.circom";
include "@zk-kit/binary-merkle-root.circom/src/binary-merkle-root.circom";

template CleanLane(D) {
    signal input secret, depth, index, siblings[D];
    signal input cleanSetRoot, scope, trader, token, chainId, quoteAmount;
    signal output nullifierHash;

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

    var x, y;
    (x,y) = BabyPbk()(secret);
    signal leaf <== Poseidon(2)([x,y]);
    scope === token;
    nullifierHash <== Poseidon(2)([scope, secret]);
    signal root <== BinaryMerkleRoot(D)(leaf, depth, index, siblings);
    root === cleanSetRoot;
    signal bind_cleanSetRoot <== cleanSetRoot * cleanSetRoot;
    signal bind_scope <== scope * scope;
    signal bind_trader <== trader * trader;
    signal bind_token <== token * token;
    signal bind_chainId <== chainId * chainId;
    signal bind_quoteAmount <== quoteAmount * quoteAmount;
}
component main {public [cleanSetRoot, scope, trader, token, chainId, quoteAmount]} = CleanLane(20);
