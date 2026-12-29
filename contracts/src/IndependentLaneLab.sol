// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./CleanLaneTradeModule.sol";
import "./CleanLaneCustomData.sol";
import {IOpenFourFeeRouter as Router} from "openfour/interfaces/IOpenFourFeeRouter.sol";

/// Chain-97 evidence harness. No OpenFour registration, token transfer or fee collection.
/// The operator relays different proof-bound trader addresses at a fixed logical offset.
contract IndependentLaneLab {
    address public immutable operator;
    address public immutable scopeToken;
    CleanLaneTradeModule public trade;
    CleanLaneCustomData public data;
    CleanLaneVerifier public verifier;
    uint256 public phase;
    uint256 public tradingId;
    address public firstTrader;
    uint256 public replacementRoot;
    event Decision(
        uint8 indexed scenario,
        address indexed trader,
        uint256 indexed nullifier,
        uint256 amount,
        uint256 spent,
        uint256 proofRoot,
        uint256 currentRoot,
        uint16 totalBps
    );

    constructor(address tokenOverride) {
        require(block.chainid == 97, "chain 97 only");
        scopeToken = tokenOverride == address(0) ? address(this) : tokenOverride;
        operator = msg.sender;
    }
    modifier onlyOperator() {
        require(block.chainid == 97 && msg.sender == operator, "operator");
        _;
    }

    function configure(
        CleanLaneTradeModule t,
        CleanLaneCustomData d,
        CleanLaneVerifier v,
        uint256 root,
        uint256 nextRoot
    ) external onlyOperator {
        require(address(data) == address(0) && root != nextRoot && nextRoot > 0);
        trade = t;
        data = d;
        verifier = v;
        replacementRoot = nextRoot;
        t.init(scopeToken, address(this), "", "1");
        d.init(
            scopeToken,
            address(this),
            abi.encode(900000 ether, address(this), address(0xdead), root, uint256(1), uint256(7)),
            "1"
        );
    }

    function feeRouter() external view returns (address) {
        return address(this);
    }

    function feeConfig() external pure returns (Router.FeeConfig memory f) {
        f.protocolFeeBps = 50;
        f.developerFeePoolBps = 50;
        f.maxTaxBps = 10000;
        f.maxTaxTiers = 5;
        f.maxProtocolDevFeeBps = 100;
    }

    // Return Core.tokens' flattened tuple, omitting the single dynamic struct offset.
    fallback(bytes calldata input) external returns (bytes memory) {
        require(bytes4(input) == IOpenFourCore.tokens.selector && abi.decode(input[4:], (address)) == scopeToken);
        T.RuntimeConfig memory r;
        r.token = scopeToken;
        r.customData = address(data);
        r.maxSupply = 900000 ether;
        r.name = "Lab";
        r.symbol = "LAB";
        bytes memory buf = abi.encode(r);
        assembly ("memory-safe") { return(add(buf, 64), sub(mload(buf), 32)) }
    }

    function demonstrate(bytes calldata proof) external onlyOperator {
        require(phase < 3 && proof.length == 480);
        (uint256[2] memory a, uint256[2][2] memory b, uint256[2] memory c, uint256[7] memory p) =
            abi.decode(proof, (uint256[2], uint256[2][2], uint256[2], uint256[7]));
        require(
            verifier.verifyProof(a, b, c, p) && p[1] == data.cleanSetRoot() && p[2] == uint160(scopeToken)
                && p[4] == p[2] && p[5] == 97,
            "invalid proof"
        );
        require(p[3] > 0 && p[3] <= type(uint160).max);
        address trader = address(uint160(p[3]));
        uint256 requested = phase == 0 ? 6000 ether : phase == 1 ? 4000 ether : 1 ether;
        require(p[6] == requested);
        if (phase == 0) {
            firstTrader = trader;
            tradingId = p[0];
        } else {
            require(tradingId == p[0] && trader != firstTrader, "identity or trader");
        }
        uint256 beforeSpend = data.nullifierSpent(p[0]);
        if (phase == 1) require(beforeSpend + requested > data.cap(), "must exceed");
        if (phase == 2) {
            require(beforeSpend + requested <= data.cap(), "isolate stale root");
            data.rotate(replacementRoot);
        }
        T.TradeContext memory x;
        x.token = scopeToken;
        x.trader = trader;
        x.isBuy = true;
        x.amount = requested;
        x.proof = proof;
        x.blockNumber = data.launchBlock();
        T.TradeResult memory decision = trade.evaluate(x);
        require(decision.allowed && decision.fees.length == (phase == 0 ? 0 : 1));
        uint16 rate = 100 + (decision.fees.length == 0 ? uint16(0) : decision.fees[0].bps);
        require(rate == (phase == 0 ? 100 : 10000), "unexpected fee");
        data.afterHook(
            T.TradeHookContext(
                scopeToken, trader, requested, requested, true, block.timestamp, x.blockNumber, 0, 0, proof
            )
        );
        uint256 spent = data.nullifierSpent(p[0]);
        require(spent == 6000 ether);
        phase++;
        emit Decision(uint8(phase), trader, p[0], requested, spent, p[1], data.cleanSetRoot(), rate);
    }
}
