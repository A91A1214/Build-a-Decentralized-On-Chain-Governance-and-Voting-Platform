"use client";

import { useState, useEffect } from "react";
import { ethers } from "ethers";
import { Layout, PlusCircle, CheckCircle, XCircle, Clock, Wallet, BarChart3, ChevronRight, Info } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

// ABIs - In a real project these would be imported from artifacts
const TOKEN_ABI = ["function balanceOf(address) view returns (uint256)", "function delegate(address) external", "function delegates(address) view returns (address)"];
const GOVERNOR_ABI = [
    "function propose(address[], uint256[], bytes[], string, uint8) returns (uint256)",
    "function castVote(uint256, uint8) returns (uint256)",
    "function state(uint256) view returns (uint8)",
    "function proposalVotes(uint256) view returns (uint256 againstVotes, uint256 forVotes, uint256 abstainVotes)",
    "event ProposalCreated(uint256 proposalId, address proposer, address[] targets, uint256[] values, string[] signatures, bytes[] calldatas, uint256 startBlock, uint256 endBlock, string description)"
];

const PROPOSAL_STATES = ["Pending", "Active", "Canceled", "Defeated", "Succeeded", "Queued", "Expired", "Executed"];

export default function GovernanceClient() {
    const [account, setAccount] = useState<string>("");
    const [provider, setProvider] = useState<any>(null);
    const [proposals, setProposals] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [tokenBalance, setTokenBalance] = useState("0");
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newProposal, setNewProposal] = useState({ title: "", description: "", type: 0 });

    const tokenAddress = process.env.NEXT_PUBLIC_TOKEN_ADDRESS || "0x5FbDB2315678afecb367f032d93F642f64180aa3";
    const governorAddress = process.env.NEXT_PUBLIC_GOVERNOR_ADDRESS || "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";

    const connectWallet = async () => {
        if ((window as any).ethereum) {
            try {
                const accounts = await (window as any).ethereum.request({ method: "eth_requestAccounts" });
                const _provider = new ethers.BrowserProvider((window as any).ethereum);
                setAccount(accounts[0]);
                setProvider(_provider);
                fetchTokenBalance(accounts[0], _provider);
            } catch (err) {
                console.error("Connection failed", err);
            }
        } else {
            alert("Please install MetaMask!");
        }
    };

    const fetchTokenBalance = async (addr: string, _provider: any) => {
        const contract = new ethers.Contract(tokenAddress, TOKEN_ABI, _provider);
        const balance = await contract.balanceOf(addr);
        setTokenBalance(ethers.formatEther(balance));
    };

    const fetchProposals = async () => {
        if (!provider) return;
        setLoading(true);
        try {
            const governor = new ethers.Contract(governorAddress, GOVERNOR_ABI, provider);
            const filter = governor.filters.ProposalCreated();
            const events = await governor.queryFilter(filter, -10000); // Last 10k blocks

            const fetchedProposals = await Promise.all(events.map(async (event: any) => {
                const id = event.args[0];
                const desc = event.args[8];
                const st = await governor.state(id);
                const votes = await governor.proposalVotes(id);

                return {
                    id: id.toString(),
                    title: desc.split("\n")[0],
                    description: desc,
                    status: PROPOSAL_STATES[Number(st)],
                    votes: {
                        for: ethers.formatUnits(votes.forVotes, 18),
                        against: ethers.formatUnits(votes.againstVotes, 18),
                        abstain: ethers.formatUnits(votes.abstainVotes, 18)
                    }
                };
            }));
            setProposals(fetchedProposals.reverse());
        } catch (err) {
            console.error("Fetch proposals failed", err);
        }
        setLoading(false);
    };

    useEffect(() => {
        if (provider) {
            fetchProposals();
        }
    }, [provider]);

    const castVote = async (proposalId: string, support: number) => {
        if (!provider) return;
        try {
            const signer = await provider.getSigner();
            const governor = new ethers.Contract(governorAddress, GOVERNOR_ABI, signer);
            const tx = await governor.castVote(BigInt(proposalId), support);
            await tx.wait();
            fetchProposals();
        } catch (err) {
            console.error("Vote failed", err);
        }
    };

    const createProposal = async () => {
        if (!provider) return;
        try {
            const signer = await provider.getSigner();
            const governor = new ethers.Contract(governorAddress, GOVERNOR_ABI, signer);
            const tx = await governor.propose(
                [account], // dummy target
                [0],
                ["0x"],
                `${newProposal.title}\n${newProposal.description}`,
                newProposal.type
            );
            await tx.wait();
            setShowCreateModal(false);
            fetchProposals();
        } catch (err) {
            console.error("Proposal failed", err);
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case "Active": return <Clock className="text-blue-400 w-4 h-4" />;
            case "Succeeded":
            case "Executed": return <CheckCircle className="text-green-400 w-4 h-4" />;
            case "Defeated":
            case "Canceled": return <XCircle className="text-red-400 w-4 h-4" />;
            default: return <Info className="text-gray-400 w-4 h-4" />;
        }
    };

    return (
        <div className="max-w-6xl mx-auto p-8">
            <header className="flex justify-between items-center mb-12">
                <div>
                    <h1 className="text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-500">
                        Governance Dashboard
                    </h1>
                    <p className="text-gray-400 mt-2">Decentralized Voting Platform</p>
                </div>
                <div className="flex gap-4 items-center">
                    {account ? (
                        <div className="flex flex-col items-end">
                            <span data-testid="user-address" className="text-sm font-mono glass px-3 py-1 text-blue-300">
                                {account.slice(0, 6)}...{account.slice(-4)}
                            </span>
                            <span className="text-xs text-gray-500 mt-1">{tokenBalance} GT Tokens</span>
                        </div>
                    ) : (
                        <button
                            data-testid="connect-wallet-button"
                            onClick={connectWallet}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg flex items-center gap-2 transition-all shadow-lg shadow-blue-900/20"
                        >
                            <Wallet size={18} />
                            Connect Wallet
                        </button>
                    )}
                </div>
            </header>

            <main>
                <div className="flex justify-between items-center mb-8">
                    <h2 className="text-2xl font-semibold flex items-center gap-2">
                        <BarChart3 className="text-purple-400" />
                        Proposals
                    </h2>
                    <button
                        onClick={() => setShowCreateModal(true)}
                        className="bg-white/5 hover:bg-white/10 text-white px-4 py-2 rounded-lg flex items-center gap-2 glass transition-all"
                    >
                        <PlusCircle size={18} />
                        New Proposal
                    </button>
                </div>

                <div className="grid gap-6">
                    {proposals.length === 0 ? (
                        <div className="glass p-12 text-center text-gray-500">
                            {loading ? "Loading proposals..." : "No proposals found."}
                        </div>
                    ) : (
                        proposals.map((proposal) => (
                            <div
                                key={proposal.id}
                                data-testid="proposal-list-item"
                                className="glass p-6 hover:border-blue-500/50 transition-all group"
                            >
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <div className="flex items-center gap-3 mb-2">
                                            <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider ${proposal.status === "Active" ? "bg-blue-500/20 text-blue-400" :
                                                proposal.status === "Succeeded" ? "bg-green-500/20 text-green-400" : "bg-gray-500/20 text-gray-400"
                                                }`}>
                                                {proposal.status}
                                            </span>
                                            <span className="text-gray-500 text-sm">#{proposal.id.slice(0, 8)}</span>
                                        </div>
                                        <h3 className="text-xl font-bold mb-1">{proposal.title}</h3>
                                    </div>
                                    <div className="flex flex-col items-end">
                                        {getStatusIcon(proposal.status)}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                                    <div className="grid grid-cols-1 gap-4">
                                        <div className="bg-green-500/5 p-3 rounded-lg border border-green-500/10">
                                            <div className="text-xs text-green-500 uppercase font-bold mb-1">For</div>
                                            <div className="text-lg font-mono">{proposal.votes.for}</div>
                                        </div>
                                        <div className="bg-red-500/5 p-3 rounded-lg border border-red-500/10">
                                            <div className="text-xs text-red-500 uppercase font-bold mb-1">Against</div>
                                            <div className="text-lg font-mono">{proposal.votes.against}</div>
                                        </div>
                                        <div className="bg-gray-500/5 p-3 rounded-lg border border-gray-500/10">
                                            <div className="text-xs text-gray-500 uppercase font-bold mb-1">Abstain</div>
                                            <div className="text-lg font-mono">{proposal.votes.abstain}</div>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-center bg-white/5 rounded-lg p-2 h-40">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <PieChart>
                                                <Pie
                                                    data={[
                                                        { name: 'For', value: parseFloat(proposal.votes.for) || 0.001 },
                                                        { name: 'Against', value: parseFloat(proposal.votes.against) || 0.001 },
                                                        { name: 'Abstain', value: parseFloat(proposal.votes.abstain) || 0.001 }
                                                    ]}
                                                    innerRadius={40}
                                                    outerRadius={60}
                                                    paddingAngle={5}
                                                    dataKey="value"
                                                >
                                                    <Cell fill="#4ade80" stroke="transparent" />
                                                    <Cell fill="#f87171" stroke="transparent" />
                                                    <Cell fill="#9ca3af" stroke="transparent" />
                                                </Pie>
                                                <Tooltip
                                                    contentStyle={{ background: '#111', border: '1px solid #333', borderRadius: '8px' }}
                                                    itemStyle={{ fontSize: '12px' }}
                                                />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>

                                {proposal.status === "Active" && (
                                    <div className="mt-6">
                                        <div className="flex items-center gap-2 text-xs text-blue-400 mb-4 bg-blue-500/5 w-fit px-2 py-1 rounded">
                                            <Clock size={14} />
                                            <span>Voting ends in approx. 1 week (50,400 blocks)</span>
                                        </div>
                                        <div className="pt-6 border-t border-white/5 flex gap-3">
                                            <button
                                                data-testid="vote-for-button"
                                                onClick={() => castVote(proposal.id, 1)}
                                                className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2 rounded-md font-bold transition-colors"
                                            >
                                                Vote For
                                            </button>
                                            <button
                                                data-testid="vote-against-button"
                                                onClick={() => castVote(proposal.id, 0)}
                                                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 rounded-md font-bold transition-colors"
                                            >
                                                Vote Against
                                            </button>
                                            <button
                                                data-testid="vote-abstain-button"
                                                onClick={() => castVote(proposal.id, 2)}
                                                className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-2 rounded-md font-bold transition-colors"
                                            >
                                                Abstain
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </main>

            {/* Modal for Proposing */}
            {showCreateModal && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="glass max-w-lg w-full p-8 relative">
                        <button onClick={() => setShowCreateModal(false)} className="absolute top-4 right-4 text-gray-400 hover:text-white">
                            <XCircle size={24} />
                        </button>
                        <h2 className="text-2xl font-bold mb-6">Create New Proposal</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">Title</label>
                                <input
                                    type="text"
                                    className="w-full bg-white/5 border border-white/10 rounded-lg p-3 outline-none focus:border-blue-500"
                                    value={newProposal.title}
                                    onChange={(e) => setNewProposal({ ...newProposal, title: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">Description</label>
                                <textarea
                                    className="w-full bg-white/5 border border-white/10 rounded-lg p-3 outline-none focus:border-blue-500 h-32"
                                    value={newProposal.description}
                                    onChange={(e) => setNewProposal({ ...newProposal, description: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">Voting Mechanism</label>
                                <select
                                    className="w-full bg-white/5 border border-white/10 rounded-lg p-3 outline-none focus:border-blue-500"
                                    value={newProposal.type}
                                    onChange={(e) => setNewProposal({ ...newProposal, type: parseInt(e.target.value) })}
                                >
                                    <option value={0}>Standard (1 Token = 1 Vote)</option>
                                    <option value={1}>Quadratic (Votes = √Tokens)</option>
                                </select>
                            </div>
                            <button
                                onClick={createProposal}
                                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-lg mt-6 shadow-lg shadow-blue-900/20 transition-all"
                            >
                                Submit Proposal
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
