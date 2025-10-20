// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
// import "fhevm/lib/TFHE.sol"; // Use this for production deployment
import "./mocks/MockTFHE.sol"; // Use this for local testing

/**
 * @title ConfidentialVoting
 * @dev A confidential voting system using Zama's FHE protocol
 * @notice This contract implements encrypted voting where vote choices remain confidential using TFHE
 */
contract ConfidentialVoting is Ownable, ReentrancyGuard {

    struct Proposal {
        string title;
        string description;
        uint256 deadline;
        euint32 yesVotes;      // Encrypted yes votes
        euint32 noVotes;       // Encrypted no votes
        euint32 abstainVotes;  // Encrypted abstain votes
        bool finalized;
        mapping(address => bool) hasVoted;
        mapping(address => euint8) encryptedVote; // Store encrypted vote choice (0=no, 1=yes, 2=abstain)
    }
    
    struct VoteResult {
        uint256 yesVotes;
        uint256 noVotes;
        uint256 abstainVotes;
        uint256 totalVotes;
        bool passed;
    }
    
    // State variables
    mapping(uint256 => Proposal) public proposals;
    uint256 public proposalCounter;
    mapping(address => bool) public authorizedVoters;
    uint256 public constant VOTING_PERIOD = 7 days;
    
    // Events
    event ProposalCreated(uint256 indexed proposalId, string title, uint256 deadline);
    event VoteCast(uint256 indexed proposalId, address indexed voter, bytes encryptedVote);
    event ProposalFinalized(uint256 indexed proposalId, bool passed, uint256 yesVotes, uint256 noVotes);
    event VoterAuthorized(address indexed voter);
    event VoterRevoked(address indexed voter);
    
    // Modifiers
    modifier onlyAuthorizedVoter() {
        require(authorizedVoters[msg.sender], "Not authorized to vote");
        _;
    }
    
    modifier validProposal(uint256 proposalId) {
        require(proposalId > 0 && proposalId <= proposalCounter, "Invalid proposal ID");
        _;
    }
    
    modifier votingActive(uint256 proposalId) {
        require(block.timestamp < proposals[proposalId].deadline, "Voting period ended");
        require(!proposals[proposalId].finalized, "Proposal already finalized");
        _;
    }
    
    constructor() Ownable(msg.sender) {
        // Contract deployer is automatically authorized to vote
        authorizedVoters[msg.sender] = true;
    }

    /**
     * @dev Create a new proposal
     * @param title Proposal title
     * @param description Proposal description
     */
    function createProposal(
        string memory title,
        string memory description
    ) external onlyOwner returns (uint256) {
        require(bytes(title).length > 0, "Title cannot be empty");
        require(bytes(description).length > 0, "Description cannot be empty");

        proposalCounter++;
        Proposal storage newProposal = proposals[proposalCounter];
        newProposal.title = title;
        newProposal.description = description;
        newProposal.deadline = block.timestamp + VOTING_PERIOD;
        // Initialize encrypted vote counters to 0
        newProposal.yesVotes = TFHE.asEuint32(0);
        newProposal.noVotes = TFHE.asEuint32(0);
        newProposal.abstainVotes = TFHE.asEuint32(0);
        newProposal.finalized = false;

        emit ProposalCreated(proposalCounter, title, newProposal.deadline);
        return proposalCounter;
    }
    
    /**
     * @dev Cast an encrypted vote using TFHE
     * @param proposalId ID of the proposal to vote on
     * @param encryptedVote Encrypted vote choice (0=no, 1=yes, 2=abstain)
     * @param inputProof Proof for the encrypted input
     * @notice Uses Zama's TFHE library for homomorphic encryption
     */
    function castVote(
        uint256 proposalId,
        einput encryptedVote,
        bytes calldata inputProof
    ) external validProposal(proposalId) votingActive(proposalId) onlyAuthorizedVoter nonReentrant {
        require(!proposals[proposalId].hasVoted[msg.sender], "Already voted");

        // Convert encrypted input to euint8 (0=no, 1=yes, 2=abstain)
        euint8 vote = TFHE.asEuint8(encryptedVote, inputProof);

        // Store the encrypted vote
        proposals[proposalId].hasVoted[msg.sender] = true;
        proposals[proposalId].encryptedVote[msg.sender] = vote;

        // Homomorphic computation: update vote counts based on encrypted choice
        // If vote == 1 (yes), add 1 to yesVotes
        ebool isYes = TFHE.eq(vote, TFHE.asEuint8(1));
        proposals[proposalId].yesVotes = TFHE.add(
            proposals[proposalId].yesVotes,
            TFHE.select(isYes, TFHE.asEuint32(1), TFHE.asEuint32(0))
        );

        // If vote == 0 (no), add 1 to noVotes
        ebool isNo = TFHE.eq(vote, TFHE.asEuint8(0));
        proposals[proposalId].noVotes = TFHE.add(
            proposals[proposalId].noVotes,
            TFHE.select(isNo, TFHE.asEuint32(1), TFHE.asEuint32(0))
        );

        // If vote == 2 (abstain), add 1 to abstainVotes
        ebool isAbstain = TFHE.eq(vote, TFHE.asEuint8(2));
        proposals[proposalId].abstainVotes = TFHE.add(
            proposals[proposalId].abstainVotes,
            TFHE.select(isAbstain, TFHE.asEuint32(1), TFHE.asEuint32(0))
        );

        emit VoteCast(proposalId, msg.sender, "");
    }
    
    /**
     * @dev Authorize a voter to participate in voting
     * @param voter Address of the voter to authorize
     */
    function authorizeVoter(address voter) external onlyOwner {
        require(voter != address(0), "Invalid voter address");
        require(!authorizedVoters[voter], "Voter already authorized");
        
        authorizedVoters[voter] = true;
        emit VoterAuthorized(voter);
    }
    
    /**
     * @dev Revoke voting authorization from a voter
     * @param voter Address of the voter to revoke
     */
    function revokeVoter(address voter) external onlyOwner {
        require(voter != address(0), "Invalid voter address");
        require(authorizedVoters[voter], "Voter not authorized");
        require(voter != owner(), "Cannot revoke owner");
        
        authorizedVoters[voter] = false;
        emit VoterRevoked(voter);
    }
    
    /**
     * @dev End voting early (owner only)
     * @param proposalId ID of the proposal to end early
     */
    function endVotingEarly(uint256 proposalId) external validProposal(proposalId) onlyOwner {
        require(!proposals[proposalId].finalized, "Proposal already finalized");
        proposals[proposalId].deadline = block.timestamp;
    }

    /**
     * @dev Finalize a proposal - marks it as finalized
     * @param proposalId ID of the proposal to finalize
     * @notice The encrypted vote counts remain encrypted until explicitly decrypted
     */
    function finalizeProposal(
        uint256 proposalId
    ) external validProposal(proposalId) onlyOwner nonReentrant {
        require(block.timestamp >= proposals[proposalId].deadline, "Voting period not ended");
        require(!proposals[proposalId].finalized, "Proposal already finalized");

        Proposal storage proposal = proposals[proposalId];
        proposal.finalized = true;

        // Note: Vote counts remain encrypted. To reveal results, use decryptVoteResults()
        emit ProposalFinalized(proposalId, false, 0, 0);
    }

    /**
     * @dev Decrypt and reveal vote results (for demonstration purposes)
     * @param proposalId ID of the proposal
     * @notice In production, decryption would be done off-chain via gateway/KMS
     */
    function decryptVoteResults(uint256 proposalId) external view validProposal(proposalId)
        returns (uint256 yesVotes, uint256 noVotes, uint256 abstainVotes, bool passed) {
        require(proposals[proposalId].finalized, "Proposal not finalized");

        Proposal storage proposal = proposals[proposalId];

        // Decrypt the vote counts
        yesVotes = TFHE.decrypt(proposal.yesVotes);
        noVotes = TFHE.decrypt(proposal.noVotes);
        abstainVotes = TFHE.decrypt(proposal.abstainVotes);

        // Determine if proposal passed
        passed = (yesVotes > noVotes) && (yesVotes + noVotes + abstainVotes > 0);

        return (yesVotes, noVotes, abstainVotes, passed);
    }
    
    /**
     * @dev Get proposal details
     * @param proposalId ID of the proposal
     */
    function getProposal(uint256 proposalId) external view validProposal(proposalId) 
        returns (string memory title, string memory description, uint256 deadline, bool finalized) {
        Proposal storage proposal = proposals[proposalId];
        return (proposal.title, proposal.description, proposal.deadline, proposal.finalized);
    }
    
    /**
     * @dev Get vote results for a finalized proposal (decrypted)
     * @param proposalId ID of the proposal
     * @notice This function decrypts the vote counts - use with caution
     */
    function getVoteResults(uint256 proposalId) external view validProposal(proposalId)
        returns (VoteResult memory) {
        require(proposals[proposalId].finalized, "Proposal not finalized");

        Proposal storage proposal = proposals[proposalId];

        // Decrypt the encrypted vote counts
        uint256 yesVotes = TFHE.decrypt(proposal.yesVotes);
        uint256 noVotes = TFHE.decrypt(proposal.noVotes);
        uint256 abstainVotes = TFHE.decrypt(proposal.abstainVotes);

        uint256 totalVotes = yesVotes + noVotes + abstainVotes;
        bool passed = (yesVotes > noVotes) && (totalVotes > 0);

        return VoteResult({
            yesVotes: yesVotes,
            noVotes: noVotes,
            abstainVotes: abstainVotes,
            totalVotes: totalVotes,
            passed: passed
        });
    }

    /**
     * @dev Check if a voter has voted on a proposal
     * @param proposalId ID of the proposal
     * @param voter Address of the voter
     */
    function hasVoted(uint256 proposalId, address voter) external view validProposal(proposalId) returns (bool) {
        return proposals[proposalId].hasVoted[voter];
    }
    
    /**
     * @dev Get total number of proposals
     */
    function getProposalCount() external view returns (uint256) {
        return proposalCounter;
    }
    
    /**
     * @dev Check if voting is still active for a proposal
     * @param proposalId ID of the proposal
     */
    function isVotingActive(uint256 proposalId) external view validProposal(proposalId) returns (bool) {
        return block.timestamp < proposals[proposalId].deadline && !proposals[proposalId].finalized;
    }
}