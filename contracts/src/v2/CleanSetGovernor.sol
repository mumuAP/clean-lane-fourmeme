// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// Each address casts its vote by a transaction. Metadata is an attestation, not a proof of set size.
contract CleanSetGovernor {
    struct Set {
        uint256 root;
        bytes32 contentHash;
        uint32 count;
        uint32 policy;
    }
    Set public current;
    Set public pending;
    mapping(address => bool) public signer;
    mapping(uint256 => mapping(address => bool)) public voted;
    uint256 public immutable threshold;
    uint256 public immutable delay;
    uint256 public immutable minCount;
    uint256 public immutable interval;
    uint256 public nonce;
    uint256 public approvals;
    uint256 public eta;
    uint256 public next;
    event Proposed(uint256 indexed id, uint256 root, bytes32 contentHash, uint256 count, uint256 policy);
    event Queued(uint256 indexed id, uint256 eta);
    event Cancelled(uint256 indexed id);
    event Activated(uint256 indexed id, uint256 root, bytes32 contentHash, uint256 count, uint256 policy);
    modifier member() {
        require(signer[msg.sender], "signer");
        _;
    }

    constructor(address[] memory voters, uint256 m, uint256 wait, uint256 pause, uint256 minimum, Set memory initial) {
        require(
            m >= 2 && m <= voters.length && voters.length <= 16 && wait >= 60 && wait <= 7 days && pause >= 60
                && pause <= 30 days && minimum >= 8 && minimum <= 2 ** 20
        );
        for (uint256 i; i < voters.length; i++) {
            address a = voters[i];
            require(a != address(0) && !signer[a]);
            signer[a] = true;
        }
        threshold = m;
        delay = wait;
        interval = pause;
        minCount = minimum;
        check(initial);
        current = initial;
        next = block.timestamp + pause;
        emit Activated(0, initial.root, initial.contentHash, initial.count, initial.policy);
    }

    function check(Set memory s) private view {
        require(
            s.root > 0 && s.root < 21888242871839275222246405745257275088548364400416034343698204186575808495617
                && s.contentHash != 0 && s.count >= minCount && s.count <= 2 ** 20 && s.policy > 0
                && s.policy >= current.policy
        );
    }

    function root() external view returns (uint256) {
        return current.root;
    }

    function propose(Set calldata s) external member {
        require(pending.root == 0 && s.root != current.root);
        check(s);
        pending = s;
        nonce++;
        emit Proposed(nonce, s.root, s.contentHash, s.count, s.policy);
        vote(nonce);
    }

    function vote(uint256 id) public member {
        require(id == nonce && pending.root != 0 && eta == 0 && !voted[id][msg.sender]);
        voted[id][msg.sender] = true;
        if (++approvals == threshold) {
            eta = block.timestamp + delay;
            if (eta < next) eta = next;
            emit Queued(id, eta);
        }
    }

    function cancel(uint256 id) external member {
        require(id == nonce && pending.root != 0);
        clear();
        emit Cancelled(id);
    }

    function clear() private {
        delete pending;
        eta = 0;
        approvals = 0;
    }

    function activate(uint256 id) external {
        require(id == nonce && eta != 0 && block.timestamp >= eta);
        current = pending;
        clear();
        next = block.timestamp + interval;
        emit Activated(id, current.root, current.contentHash, current.count, current.policy);
    }
}
