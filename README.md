# Decentralized On-Chain Voting Platform

This project implements a secure and transparent governance system using an ERC-20 governance token and the OpenZeppelin Governor framework. It supports both **Standard (1 Token = 1 Vote)** and **Quadratic (Votes = √Tokens)** voting mechanisms.

## Core Features

- **Governance Token**: ERC-20 token with delegation and snapshot capabilities.
- **Governor Contract**: Manages proposals, voting periods, and quorum.
- **Quadratic Voting**: Reduces the influence of large token holders by quadratically increasing the cost of votes.
- **Frontend DApp**: Interactive dashboard for connecting wallets, viewing/creating proposals, and casting votes.
- **Containerized Environment**: Quick setup using Docker and Docker Compose.

## Prerequisites

- [Docker](https://www.docker.com/get-started) and [Docker Compose](https://docs.docker.com/compose/install/)
- [MetaMask](https://metamask.io/) browser extension

## Quick Start

1. **Clone the repository** (if you haven't already).
2. **Start the environment**:
   ```bash
   docker-compose up --build
   ```
3. **Configure MetaMask**:
   - Connection: `http://localhost:8545`
   - Chain ID: `31337`
4. **Access the Dashboard**:
   - Open `http://localhost:3000` in your browser.

## Project Structure

- `/contracts`: Solidity smart contracts (GovernanceToken, MyGovernor).
- `/scripts`: Deployment scripts.
- `/test`: Unit tests for governance logic.
- `/frontend`: Next.js frontend application.
- `docker-compose.yml`: Orchestration of blockchain node and frontend.

## Governance Lifecycle

1. **Delegation**: Users must delegate their tokens to themselves or others to gain voting power.
2. **Proposal**: Users with enough tokens can create new proposals (Standard or Quadratic).
3. **Voting**: After a 1-block delay, users can cast votes during the 1-week voting period.
4. **Execution**: Succeeded proposals can be executed on-chain.

## License
MIT
