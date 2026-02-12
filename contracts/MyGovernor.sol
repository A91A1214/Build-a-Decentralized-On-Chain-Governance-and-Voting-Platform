// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/governance/Governor.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorSettings.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorCountingSimple.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorVotes.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorVotesQuorumFraction.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";

contract MyGovernor is Governor, GovernorSettings, GovernorCountingSimple, GovernorVotes, GovernorVotesQuorumFraction {
    enum VotingType { Standard, Quadratic }

    struct ProposalInfo {
        VotingType votingType;
    }

    mapping(uint256 => ProposalInfo) public proposalInfos;

    constructor(IVotes _token, uint256 _quorumPercentage)
        Governor("MyGovernor")
        GovernorSettings(1 /* 1 block voting delay */, 50400 /* 1 week voting period */, 1000e18 /* 1000 tokens threshold */)
        GovernorVotes(_token)
        GovernorVotesQuorumFraction(_quorumPercentage)
    {}

    function propose(
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        string memory description,
        VotingType votingType
    ) public virtual returns (uint256) {
        uint256 proposalId = propose(targets, values, calldatas, description);
        proposalInfos[proposalId] = ProposalInfo(votingType);
        return proposalId;
    }

    // Override _countVote to support Quadratic Voting
    function _countVote(
        uint256 proposalId,
        address account,
        uint8 support,
        uint256 weight,
        bytes memory params
    ) internal virtual override(Governor, GovernorCountingSimple) {
        uint256 finalWeight = weight;
        if (proposalInfos[proposalId].votingType == VotingType.Quadratic) {
            finalWeight = Math.sqrt(weight);
        }
        super._countVote(proposalId, account, support, finalWeight, params);
    }

    // Required overrides by Solidity
    function votingDelay() public view override(Governor, GovernorSettings) returns (uint256) {
        return super.votingDelay();
    }

    function votingPeriod() public view override(Governor, GovernorSettings) returns (uint256) {
        return super.votingPeriod();
    }

    function quorum(uint256 blockNumber) public view override(Governor, GovernorVotesQuorumFraction) returns (uint256) {
        return super.quorum(blockNumber);
    }

    function state(uint256 proposalId) public view override(Governor) returns (ProposalState) {
        return super.state(proposalId);
    }

    function proposalThreshold() public view override(Governor, GovernorSettings) returns (uint256) {
        return super.proposalThreshold();
    }

    function _propose(
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        string memory description,
        address proposer
    ) internal override(Governor) returns (uint256) {
        return super._propose(targets, values, calldatas, description, proposer);
    }

    function _castVote(
        uint256 proposalId,
        address account,
        uint8 support,
        string memory reason,
        bytes memory params
    ) internal override(Governor) returns (uint256) {
        return super._castVote(proposalId, account, support, reason, params);
    }

    function _executor() internal view override(Governor) returns (address) {
        return super._executor();
    }
}
