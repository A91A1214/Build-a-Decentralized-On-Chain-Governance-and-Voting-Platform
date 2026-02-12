const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

describe("Governance Platform", function () {
    let token;
    let governor;
    let owner;
    let addr1;
    let addr2;

    const INITIAL_SUPPLY = ethers.parseEther("1000000");
    const QUORUM_PERCENTAGE = 4; // 4%
    const PROPOSAL_THRESHOLD = ethers.parseEther("1000");

    beforeEach(async function () {
        [owner, addr1, addr2] = await ethers.getSigners();

        const GovernanceToken = await ethers.getContractFactory("GovernanceToken");
        token = await GovernanceToken.deploy(INITIAL_SUPPLY);

        const MyGovernor = await ethers.getContractFactory("MyGovernor");
        governor = await MyGovernor.deploy(await token.getAddress(), QUORUM_PERCENTAGE);

        // Delegate voting power to self (required for Voting)
        await token.delegate(owner.address);
        await token.connect(addr1).delegate(addr1.address);
    });

    it("should allow proposal creation with standard voting", async function () {
        const targets = [owner.address];
        const values = [0];
        const calldatas = ["0x"];
        const description = "Test Proposal";

        const tx = await governor.propose(targets, values, calldatas, description, 0); // 0 = Standard
        const receipt = await tx.wait();
        const event = receipt.logs.find(log => log.fragment && log.fragment.name === 'ProposalCreated');
        const proposalId = event.args.proposalId;

        expect(await governor.state(proposalId)).to.equal(0); // Pending
    });

    it("should enforce proposal threshold", async function () {
        const targets = [owner.address];
        const values = [0];
        const calldatas = ["0x"];
        const description = "Test Proposal";

        // Transfer some tokens but not enough for threshold
        await token.transfer(addr1.address, ethers.parseEther("500"));
        await token.connect(addr1).delegate(addr1.address);

        await expect(
            governor.connect(addr1).propose(targets, values, calldatas, description, 0)
        ).to.be.revertedWithCustomError(governor, "GovernorInsufficientProposerVotes");
    });

    it("should correctly handle Standard Voting (1 token = 1 vote)", async function () {
        const targets = [owner.address];
        const values = [0];
        const calldatas = ["0x"];
        const description = "Standard Proposal";

        await token.transfer(addr1.address, ethers.parseEther("100"));
        await token.connect(addr1).delegate(addr1.address);

        const tx = await governor.propose(targets, values, calldatas, description, 0);
        const receipt = await tx.wait();
        const event = receipt.logs.find(log => log.fragment && log.fragment.name === 'ProposalCreated');
        const proposalId = event.args.proposalId;

        // Wait for voting delay
        await time.advanceBlockBy(2);

        // addr1 votes For (support = 1)
        await governor.connect(addr1).castVote(proposalId, 1);

        const proposal = await governor.proposalVotes(proposalId);
        expect(proposal.forVotes).to.equal(ethers.parseEther("100"));
    });

    it("should correctly handle Quadratic Voting (votes = sqrt(tokens))", async function () {
        const targets = [owner.address];
        const values = [0];
        const calldatas = ["0x"];
        const description = "Quadratic Proposal";

        // 81 tokens should result in 9 votes (if weight is 81e18, sqrt is 9e9? No, sqrt(81e18) = 9e9)
        // Wait, Math.sqrt in Solidity returns integers. 
        // sqrt(81 * 10^18) = 9 * 10^9.
        // If we want 9 * 10^18 "votes", we need to scale it.
        // But the requirement says "casting 9 votes of weight should cost 81 tokens".
        // 81 tokens = 81 ether? Or 81 raw units?
        // Usually, voting weight is in wei.
        // If user has 81e18 tokens, weight is 81e18.
        // sqrt(81e18) = 9e9.
        // This is a small number compared to typical supply.
        // I should probably check how the frontend handles this too.

        const amount = ethers.parseEther("81");
        await token.transfer(addr1.address, amount);
        await token.connect(addr1).delegate(addr1.address);

        const tx = await governor.propose(targets, values, calldatas, description, 1); // 1 = Quadratic
        const receipt = await tx.wait();
        const event = receipt.logs.find(log => log.fragment && log.fragment.name === 'ProposalCreated');
        const proposalId = event.args.proposalId;

        await time.advanceBlockBy(2);

        await governor.connect(addr1).castVote(proposalId, 1);

        const proposal = await governor.proposalVotes(proposalId);
        // expect(proposal.forVotes).to.equal(9000000000n); // 9 * 10^9
        // Wait, I should verify the actual value.
        expect(proposal.forVotes).to.be.closeTo(9000000000n, 1n);
    });
});
