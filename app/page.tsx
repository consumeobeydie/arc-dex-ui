"use client";
import { useState, useEffect } from "react";
import { useAccount, useConnect, useDisconnect, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { injected } from "wagmi/connectors";
import { parseUnits, formatUnits } from "viem";
import { ARCDEX, USDC, EURC, ARCDEX_ABI, ERC20_ABI } from "@/lib/constants";

type Tab = "swap" | "liquidity" | "pool";

export default function Home() {
  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();
  const { writeContract, data: txHash, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  const [tab, setTab] = useState<Tab>("swap");
  const [tokenIn, setTokenIn] = useState<"USDC" | "EURC">("USDC");
  const [amountIn, setAmountIn] = useState("");
  const [amountOut, setAmountOut] = useState("0");
  const [liquidityA, setLiquidityA] = useState("");
  const [liquidityB, setLiquidityB] = useState("");
  const [removeShares, setRemoveShares] = useState("");
  const [log, setLog] = useState<string[]>([]);

  const addLog = (msg: string) => setLog(prev => [`${new Date().toLocaleTimeString()} — ${msg}`, ...prev].slice(0, 15));

  // Read pool data
  const { data: price, refetch: refetchPrice } = useReadContract({ address: ARCDEX, abi: ARCDEX_ABI, functionName: "getPrice" });
  const { data: reserveA, refetch: refetchA } = useReadContract({ address: ARCDEX, abi: ARCDEX_ABI, functionName: "reserveA" });
  const { data: reserveB, refetch: refetchB } = useReadContract({ address: ARCDEX, abi: ARCDEX_ABI, functionName: "reserveB" });
  const { data: totalShares } = useReadContract({ address: ARCDEX, abi: ARCDEX_ABI, functionName: "totalShares" });
  const { data: userShares } = useReadContract({ address: ARCDEX, abi: ARCDEX_ABI, functionName: "shares", args: address ? [address] : undefined });
  const { data: usdcBalance } = useReadContract({ address: USDC, abi: ERC20_ABI, functionName: "balanceOf", args: address ? [address] : undefined });
  const { data: eurcBalance } = useReadContract({ address: EURC, abi: ERC20_ABI, functionName: "balanceOf", args: address ? [address] : undefined });

  // Preview swap amount
  const { data: previewOut } = useReadContract({
    address: ARCDEX,
    abi: ARCDEX_ABI,
    functionName: "getAmountOut",
    args: amountIn && Number(amountIn) > 0
      ? [tokenIn === "USDC" ? USDC : EURC, parseUnits(amountIn, 6)]
      : undefined,
  });

  useEffect(() => {
    if (previewOut) setAmountOut(formatUnits(previewOut as bigint, 6));
  }, [previewOut]);

  useEffect(() => {
    if (isSuccess) {
      addLog("✅ Transaction confirmed!");
      refetchPrice(); refetchA(); refetchB();
    }
  }, [isSuccess]);

  const priceData = price as [bigint, bigint] | undefined;
  const ra = reserveA as bigint | undefined;
  const rb = reserveB as bigint | undefined;

  async function handleApproveAndSwap() {
    if (!amountIn || !address) return;
    const token = tokenIn === "USDC" ? USDC : EURC;
    const amount = parseUnits(amountIn, 6);
    addLog(`Approving ${amountIn} ${tokenIn}...`);
    writeContract({ address: token, abi: ERC20_ABI, functionName: "approve", args: [ARCDEX, amount] });
    addLog(`Swapping ${amountIn} ${tokenIn}...`);
  }

  async function handleSwap() {
    if (!amountIn || !address) return;
    const token = tokenIn === "USDC" ? USDC : EURC;
    const amount = parseUnits(amountIn, 6);
    addLog(`Swapping ${amountIn} ${tokenIn}...`);
    writeContract({ address: ARCDEX, abi: ARCDEX_ABI, functionName: "swap", args: [token, amount, 0n] });
  }

  async function handleApproveUsdc() {
    if (!liquidityA || !address) return;
    const amtA = parseUnits(liquidityA, 6);
    addLog(`Approving ${liquidityA} USDC...`);
    writeContract({ address: USDC, abi: ERC20_ABI, functionName: "approve", args: [ARCDEX, amtA] });
  }

  async function handleApproveEurc() {
    if (!liquidityB || !address) return;
    const amtB = parseUnits(liquidityB, 6);
    addLog(`Approving ${liquidityB} EURC...`);
    writeContract({ address: EURC, abi: ERC20_ABI, functionName: "approve", args: [ARCDEX, amtB] });
  }

  async function handleAddLiquidity() {
    if (!liquidityA || !liquidityB || !address) return;
    const amtA = parseUnits(liquidityA, 6);
    const amtB = parseUnits(liquidityB, 6);
    addLog(`Adding liquidity: ${liquidityA} USDC + ${liquidityB} EURC...`);
    writeContract({ address: ARCDEX, abi: ARCDEX_ABI, functionName: "addLiquidity", args: [amtA, amtB, 0n] });
  }

  async function handleRemoveLiquidity() {
    if (!removeShares || !address) return;
    const shares = parseUnits(removeShares, 6);
    addLog(`Removing ${removeShares} shares...`);
    writeContract({ address: ARCDEX, abi: ARCDEX_ABI, functionName: "removeLiquidity", args: [shares, 0n, 0n] });
  }

  const fmt = (v: bigint | undefined, d = 6) => v ? Number(formatUnits(v, d)).toFixed(4) : "0.0000";
  const fmtPrice = (v: bigint | undefined) => v ? (Number(v) / 1e18).toFixed(6) : "0.000000";

  return (
    <main className="min-h-screen bg-gray-950 text-white p-4 md:p-8">
      <div className="max-w-lg mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">ArcDEX</h1>
            <p className="text-xs text-gray-500 mt-0.5">USDC / EURC · Arc Testnet</p>
          </div>
          <button
            onClick={() => isConnected ? disconnect() : connect({ connector: injected() })}
            className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-2 rounded-lg transition"
          >
            {isConnected ? `${address?.slice(0, 6)}...${address?.slice(-4)}` : "Connect Wallet"}
          </button>
        </div>

        {/* Pool Stats */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-3 text-center">
            <p className="text-xs text-gray-500 mb-1">USDC Reserve</p>
            <p className="text-sm font-bold text-white">{fmt(ra)}</p>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-3 text-center">
            <p className="text-xs text-gray-500 mb-1">EURC Reserve</p>
            <p className="text-sm font-bold text-white">{fmt(rb)}</p>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-3 text-center">
            <p className="text-xs text-gray-500 mb-1">Price</p>
            <p className="text-sm font-bold text-indigo-400">{fmtPrice(priceData?.[0])}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-4 bg-gray-900 p-1 rounded-xl">
          {(["swap", "liquidity", "pool"] as Tab[]).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition capitalize ${tab === t ? "bg-indigo-600 text-white" : "text-gray-400 hover:text-white"}`}>
              {t}
            </button>
          ))}
        </div>

        {/* Swap Tab */}
        {tab === "swap" && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <div className="flex justify-between items-center mb-4">
              <span className="text-sm font-bold">Swap</span>
              <span className="text-xs text-gray-500">Fee: 0.3%</span>
            </div>

            {/* Token In */}
            <div className="bg-gray-950 rounded-xl p-4 mb-2">
              <div className="flex justify-between mb-2">
                <span className="text-xs text-gray-500">From</span>
                <span className="text-xs text-gray-500">Balance: {tokenIn === "USDC" ? fmt(usdcBalance as bigint) : fmt(eurcBalance as bigint)}</span>
              </div>
              <div className="flex gap-3 items-center">
                <input
                  type="number"
                  placeholder="0.0"
                  value={amountIn}
                  onChange={e => setAmountIn(e.target.value)}
                  className="flex-1 bg-transparent text-2xl font-bold outline-none text-white placeholder-gray-700"
                />
                <button
                  onClick={() => setTokenIn(t => t === "USDC" ? "EURC" : "USDC")}
                  className="bg-gray-800 hover:bg-gray-700 px-3 py-1.5 rounded-lg text-xs font-bold text-white transition"
                >
                  {tokenIn}
                </button>
              </div>
            </div>

            {/* Swap Arrow */}
            <div className="flex justify-center my-2">
              <button
                onClick={() => setTokenIn(t => t === "USDC" ? "EURC" : "USDC")}
                className="bg-gray-800 hover:bg-gray-700 p-2 rounded-lg transition text-gray-400"
              >
                ⇅
              </button>
            </div>

            {/* Token Out */}
            <div className="bg-gray-950 rounded-xl p-4 mb-4">
              <div className="flex justify-between mb-2">
                <span className="text-xs text-gray-500">To</span>
                <span className="text-xs text-gray-500">Balance: {tokenIn === "USDC" ? fmt(eurcBalance as bigint) : fmt(usdcBalance as bigint)}</span>
              </div>
              <div className="flex gap-3 items-center">
                <div className="flex-1 text-2xl font-bold text-gray-400">{Number(amountOut).toFixed(4)}</div>
                <div className="bg-gray-800 px-3 py-1.5 rounded-lg text-xs font-bold text-white">
                  {tokenIn === "USDC" ? "EURC" : "USDC"}
                </div>
              </div>
            </div>

            {isConnected ? (
              <div className="flex gap-2">
                <button
                  onClick={handleApproveAndSwap}
                  disabled={!amountIn || isPending || isConfirming}
                  className="flex-1 bg-gray-700 hover:bg-gray-600 disabled:opacity-40 text-white font-bold py-3.5 rounded-xl transition text-sm"
                >
                  {isPending ? "Approving..." : "1. Approve"}
                </button>
                <button
                  onClick={handleSwap}
                  disabled={!amountIn || isPending || isConfirming}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-bold py-3.5 rounded-xl transition text-sm"
                >
                  {isPending ? "Swapping..." : isConfirming ? "Confirming..." : "2. Swap"}
                </button>
              </div>
            ) : (
              <button onClick={() => connect({ connector: injected() })} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3.5 rounded-xl transition">
                Connect Wallet to Swap
              </button>
            )}
          </div>
        )}

        {/* Liquidity Tab */}
        {tab === "liquidity" && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <p className="text-sm font-bold mb-4">Add Liquidity</p>
            <div className="bg-gray-950 rounded-xl p-4 mb-3">
              <p className="text-xs text-gray-500 mb-2">USDC Amount</p>
              <input type="number" placeholder="0.0" value={liquidityA} onChange={e => setLiquidityA(e.target.value)}
                className="w-full bg-transparent text-2xl font-bold outline-none text-white placeholder-gray-700" />
            </div>
            <div className="bg-gray-950 rounded-xl p-4 mb-4">
              <p className="text-xs text-gray-500 mb-2">EURC Amount</p>
              <input type="number" placeholder="0.0" value={liquidityB} onChange={e => setLiquidityB(e.target.value)}
                className="w-full bg-transparent text-2xl font-bold outline-none text-white placeholder-gray-700" />
            </div>
            <div className="flex gap-2 mb-3">
              <button onClick={handleApproveUsdc} disabled={!liquidityA || !isConnected || isPending}
                className="flex-1 bg-gray-700 hover:bg-gray-600 disabled:opacity-40 text-white font-bold py-3 rounded-xl transition text-xs">
                1. Approve USDC
              </button>
              <button onClick={handleApproveEurc} disabled={!liquidityB || !isConnected || isPending}
                className="flex-1 bg-gray-700 hover:bg-gray-600 disabled:opacity-40 text-white font-bold py-3 rounded-xl transition text-xs">
                2. Approve EURC
              </button>
            </div>
            <button onClick={handleAddLiquidity} disabled={!liquidityA || !liquidityB || !isConnected || isPending}
              className="w-full bg-green-600 hover:bg-green-500 disabled:opacity-40 text-white font-bold py-3.5 rounded-xl transition mb-3">
              {isPending ? "Confirming..." : "3. Add Liquidity"}
            </button>

            <div className="border-t border-gray-800 pt-4 mt-2">
              <p className="text-sm font-bold mb-3">Remove Liquidity</p>
              <div className="bg-gray-950 rounded-xl p-4 mb-3">
                <p className="text-xs text-gray-500 mb-2">Shares to Remove</p>
                <input type="number" placeholder="0.0" value={removeShares} onChange={e => setRemoveShares(e.target.value)}
                  className="w-full bg-transparent text-2xl font-bold outline-none text-white placeholder-gray-700" />
              </div>
              <button onClick={handleRemoveLiquidity} disabled={!removeShares || !isConnected || isPending}
                className="w-full bg-red-700 hover:bg-red-600 disabled:opacity-40 text-white font-bold py-3.5 rounded-xl transition">
                Remove Liquidity
              </button>
            </div>
          </div>
        )}

        {/* Pool Tab */}
        {tab === "pool" && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <p className="text-sm font-bold mb-4">Pool Info</p>
            <div className="space-y-3">
              {[
                { label: "Contract", value: `${ARCDEX.slice(0,10)}...${ARCDEX.slice(-8)}` },
                { label: "USDC Reserve", value: `${fmt(ra)} USDC` },
                { label: "EURC Reserve", value: `${fmt(rb)} EURC` },
                { label: "Total Shares", value: fmt(totalShares as bigint) },
                { label: "Your Shares", value: fmt(userShares as bigint) },
                { label: "USDC → EURC", value: fmtPrice(priceData?.[0]) },
                { label: "EURC → USDC", value: fmtPrice(priceData?.[1]) },
                { label: "Fee", value: "0.3%" },
                { label: "Chain", value: "Arc Testnet (5042002)" },
              ].map(row => (
                <div key={row.label} className="flex justify-between">
                  <span className="text-xs text-gray-500">{row.label}</span>
                  <span className="text-xs text-white font-mono">{row.value}</span>
                </div>
              ))}
              <a href={`https://testnet.arcscan.app/address/${ARCDEX}`} target="_blank"
                className="block text-center text-xs text-indigo-400 mt-2 hover:underline">
                View on ArcScan →
              </a>
            </div>
          </div>
        )}

        {/* TX Hash */}
        {txHash && (
          <div className="mt-4 bg-gray-900 border border-gray-800 rounded-xl p-3">
            <p className="text-xs text-gray-500 mb-1">Transaction</p>
            <a href={`https://testnet.arcscan.app/tx/${txHash}`} target="_blank"
              className="text-xs text-indigo-400 font-mono hover:underline break-all">
              {txHash}
            </a>
          </div>
        )}

        {/* Log */}
        {log.length > 0 && (
          <div className="mt-4 bg-gray-900 border border-gray-800 rounded-xl p-3">
            <p className="text-xs text-gray-500 mb-2">Activity</p>
            {log.map((l, i) => <p key={i} className="text-xs text-gray-400">{l}</p>)}
          </div>
        )}

        {/* Footer */}
        <div className="mt-6 text-center">
          <p className="text-xs text-gray-700">ArcDEX · Arc Testnet · consumeobeydie</p>
          <a href="https://github.com/consumeobeydie/arc-dex-contract" target="_blank"
            className="text-xs text-gray-600 hover:text-gray-400 transition">GitHub →</a>
        </div>
      </div>
    </main>
  );
}
