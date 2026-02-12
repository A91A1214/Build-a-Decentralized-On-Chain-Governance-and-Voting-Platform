const hre = require("hardhat");

async function main() {
    const [deployer] = await hre.ethers.getSigners();
    console.log("Deploying contracts with the account:", deployer.address);

    // Deploy GovernanceToken
    const initialSupply = hre.ethers.parseEther("1000000"); // 1M tokens
    const GovernanceToken = await hre.ethers.getContractFactory("GovernanceToken");
    const token = await GovernanceToken.deploy(initialSupply);
    await token.waitForDeployment();
    const tokenAddress = await token.getAddress();
    console.log("GovernanceToken deployed to:", tokenAddress);

    // Deploy MyGovernor
    const quorumPercentage = 4; // 4%
    const MyGovernor = await hre.ethers.getContractFactory("MyGovernor");
    const governor = await MyGovernor.deploy(tokenAddress, quorumPercentage);
    await governor.waitForDeployment();
    const governorAddress = await governor.getAddress();
    console.log("MyGovernor deployed to:", governorAddress);

    // Delegate initial supply to deployer so they can create proposals
    const delegateTx = await token.delegate(deployer.address);
    await delegateTx.wait();
    console.log("Delegated voting power to deployer");

    console.log("\nDeployment complete!");
    console.log("Token Address:", tokenAddress);
    console.log("Governor Address:", governorAddress);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
