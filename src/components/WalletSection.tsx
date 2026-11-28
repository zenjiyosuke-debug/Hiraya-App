import { memo, useEffect, useState, type FormEvent } from 'react';
import {
  NO_AUTOFILL_INPUT_PROPS,
  NO_AUTOFILL_TEXT_INPUT_PROPS,
} from '../utils/noAutofillInputProps';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  CreditCard,
  Gem,
  History,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import type {
  DiamondPackage,
  IntegrationStatus,
  RechargeOrder,
  UserAccount,
  WalletAccount,
  WalletTransaction,
  WithdrawalRequest,
} from '../types/community';
import {
  DEFAULT_DIAMOND_PACKAGES,
  fetchDiamondPackagesFromServer,
  requestCreatorWithdrawal,
  startPaymongoRechargeCheckout,
  verifyPaymongoSessionReturn,
} from '../services/hirayaEconomyService';
import { NeonCorners } from './NeonCorners';
import { BeanIcon } from './live/actual/BeanBadge';

interface WalletSectionProps {
  myAccount: UserAccount | null;
  wallet: WalletAccount;
  transactions: WalletTransaction[];
  rechargeOrders: RechargeOrder[];
  withdrawals: WithdrawalRequest[];
  integrationStatus: IntegrationStatus | null;
  onOpenAuth: () => void;
}

type WalletTab = 'recharge' | 'history' | 'cashout';
const WALLET_LIST_STEP = 35;

export const WalletSection = memo(function WalletSection({
  myAccount,
  wallet,
  transactions,
  rechargeOrders,
  withdrawals,
  integrationStatus,
  onOpenAuth,
}: WalletSectionProps) {
  const [tab, setTab] = useState<WalletTab>('recharge');
  const [packages, setPackages] = useState<DiamondPackage[]>(
    DEFAULT_DIAMOND_PACKAGES
  );
  const [selectedPkgId, setSelectedPkgId] = useState<string>('pkg_350');
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Creator withdrawal state
  const [wdDiamonds, setWdDiamonds] = useState('500');
  const [wdGcashNumber, setWdGcashNumber] = useState('');
  const [wdAccountName, setWdAccountName] = useState('');
  const [wdBusy, setWdBusy] = useState(false);
  const [txLimit, setTxLimit] = useState(WALLET_LIST_STEP);
  const [orderLimit, setOrderLimit] = useState(WALLET_LIST_STEP);
  const [wdLimit, setWdLimit] = useState(WALLET_LIST_STEP);

  useEffect(() => {
    setTxLimit(WALLET_LIST_STEP);
    setOrderLimit(WALLET_LIST_STEP);
    setWdLimit(WALLET_LIST_STEP);
  }, [tab]);

  useEffect(() => {
    void fetchDiamondPackagesFromServer().then((list) => setPackages(list));
  }, []);

  // Automatically verify PayMongo return query parameters if user came back from GCash Checkout
  useEffect(() => {
    if (!myAccount) return;
    const params = new URLSearchParams(window.location.search);
    const payStatus = params.get('paymongo_status');
    const orderId = params.get('order_id');
    const storedSession = window.sessionStorage.getItem('hiraya_pending_pm_session');

    if (payStatus === 'returned' && orderId) {
      setVerifyLoading(true);
      void verifyPaymongoSessionReturn(storedSession || '', orderId)
        .then((res) => {
          if (res.paid) {
            setStatusMsg(
              res.alreadyCredited
                ? `Payment confirmed! ${res.diamonds ?? ''} diamonds already credited to your wallet.`
                : `GCash payment verified! +${res.diamonds ?? ''} diamonds added to your HIRAYA wallet.`
            );
          } else {
            setStatusMsg(
              res.message ||
                'Payment is still awaiting GCash confirmation. Tap Verify Pending if completed.'
            );
          }
          const nextUrl = window.location.pathname;
          window.history.replaceState({}, '', nextUrl);
        })
        .catch((err) => {
          setErrorMsg(
            err instanceof Error ? err.message : 'Unable to verify GCash return.'
          );
        })
        .finally(() => setVerifyLoading(false));
    } else if (payStatus === 'cancelled') {
      setStatusMsg('PayMongo GCash checkout was cancelled.');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [myAccount]);

  const selectedPkg =
    packages.find((p) => p.id === selectedPkgId) ?? packages[0];

  const handleCheckout = async () => {
    if (!myAccount) {
      onOpenAuth();
      return;
    }
    if (!selectedPkg) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setCheckoutLoading(true);
    try {
      const session = await startPaymongoRechargeCheckout(selectedPkg.id);
      window.sessionStorage.setItem(
        'hiraya_pending_pm_session',
        session.sessionId
      );
      window.location.assign(session.checkoutUrl);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to initiate PayMongo GCash checkout.'
      );
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleManualVerifyOrder = async (order: RechargeOrder) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setVerifyLoading(true);
    try {
      const res = await verifyPaymongoSessionReturn(
        order.paymongoSessionId,
        order.id
      );
      setStatusMsg(
        res.paid
          ? `Order ${order.id} verified (+${order.diamonds.toLocaleString()} diamonds).`
          : res.message || 'Payment not yet confirmed by PayMongo.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Verification failed.'
      );
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleWithdrawalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!myAccount) {
      onOpenAuth();
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setWdBusy(true);
    try {
      await requestCreatorWithdrawal({
        account: myAccount,
        diamonds: Number(wdDiamonds),
        gcashNumber: wdGcashNumber,
        accountName: wdAccountName,
        availableEarnings: wallet.earningsDiamonds,
      });
      setStatusMsg(
        'Creator cashout request submitted! Track review & disbursement status below.'
      );
      setWdDiamonds('500');
      setWdGcashNumber('');
      setWdAccountName('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to submit cashout request.'
      );
    } finally {
      setWdBusy(false);
    }
  };

  const paymongoMissing = integrationStatus?.missingEnv?.paymongo ?? [];

  return (
    <section id="wallet-section" className="py-4 sm:py-6">
      <div className="max-w-[1100px] mx-auto px-3 sm:px-5 space-y-5">
        {/* Wallet Balance Header */}
        <div className="tno-card-owner-glow p-5 sm:p-6">
          <NeonCorners tone="gold" />
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#F4D06F]">
                <Wallet size={14} aria-hidden="true" />
                <span>HIRAYA Diamond Wallet</span>
              </p>
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-3xl sm:text-5xl font-extrabold text-[#FFF7D6] tabular-nums">
                  {wallet.diamondBalance.toLocaleString()}
                </span>
                <span className="text-sm sm:text-base font-bold text-[#C084FC]">
                  Diamonds
                </span>
              </div>
              <p className="text-xs text-[#C4B5FD] tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="inline-flex items-center gap-1">
                  Creator Earnings (Beans):{' '}
                  <strong className="inline-flex items-center gap-1 text-[#FDE68A]">
                    <BeanIcon size={13} />
                    {wallet.earningsDiamonds.toLocaleString()} Beans
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>Total Recharged: {wallet.totalRecharged.toLocaleString()} 💎</span>
                <span aria-hidden="true">·</span>
                <span>Total Gifted: {wallet.totalSpent.toLocaleString()} 💎</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setTab('recharge')}
                className={`px-4 py-2 min-h-[44px] rounded-full text-xs font-semibold cursor-pointer ${
                  tab === 'recharge'
                    ? 'hiraya-btn-gold'
                    : 'tno-btn-gold-outline text-[#F4D06F]'
                }`}
              >
                Recharge via GCash
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                className={`px-4 py-2 min-h-[44px] rounded-full text-xs font-semibold cursor-pointer ${
                  tab === 'history'
                    ? 'tno-nav-active text-white'
                    : 'bg-[#160931] border border-[#3D1F6E] text-[#DDD3F3]'
                }`}
              >
                Transactions
              </button>
              <button
                type="button"
                onClick={() => setTab('cashout')}
                className={`px-4 py-2 min-h-[44px] rounded-full text-xs font-semibold cursor-pointer ${
                  tab === 'cashout'
                    ? 'tno-nav-active text-white'
                    : 'bg-[#160931] border border-[#3D1F6E] text-[#DDD3F3]'
                }`}
              >
                Creator Cashout
              </button>
            </div>
          </div>
        </div>

        {!myAccount && (
          <div className="tno-card-role-frame p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#DDD3F3]">
              Sign in to recharge diamonds via GCash, view transactions, or cash out creator gift earnings.
            </p>
            <button
              type="button"
              onClick={onOpenAuth}
              className="tno-nav-active px-4 py-2 min-h-[44px] rounded-full text-xs font-semibold text-white shrink-0 cursor-pointer"
            >
              Sign In / Join HIRAYA
            </button>
          </div>
        )}

        {paymongoMissing.length > 0 && (
          <div className="rounded-2xl bg-[#1D123A] border border-[#F4D06F]/45 p-3.5 text-xs text-[#FFF7D6] flex items-start gap-2.5">
            <ShieldAlert size={16} className="text-[#F4D06F] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold">PayMongo Server Configuration Required for Live GCash Checkout</p>
              <p className="text-[#C4B5FD]">
                Missing server environment variables: <span className="font-mono text-[#F4D06F]">{paymongoMissing.join(', ')}</span>. Set these in Vercel / `.env` along with `FIREBASE_SERVICE_ACCOUNT_JSON` for webhook crediting.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-[#2A0A1E] border border-[#EF4444]/60 p-3 flex items-start gap-2 text-xs text-[#FECACA]">
            <ShieldAlert size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-xl bg-[#0B261C] border border-[#34D399]/50 p-3 flex items-start gap-2 text-xs text-[#A7F3D0]">
            <CheckCircle2 size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* RECHARGE TAB */}
        {tab === 'recharge' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#F8F5FF]">
                  Recharge via GCash · PayMongo
                </h2>
                <p className="text-xs text-[#B9A9DA]">
                  Select a diamond bundle. Checkout opens official PayMongo Checkout and credits diamonds once verified.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8]">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>PayMongo Secured</span>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {packages.map((pkg) => {
                const selected = pkg.id === selectedPkgId;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => setSelectedPkgId(pkg.id)}
                    className={`tno-card-role-frame p-4 text-left space-y-2 transition-transform cursor-pointer ${
                      selected
                        ? 'ring-2 ring-[#F4D06F] -translate-y-0.5 bg-[#1D0C3E]'
                        : 'hover:-translate-y-0.5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#F4D06F] tabular-nums">
                        <Gem size={15} className="text-[#C084FC]" aria-hidden="true" />
                        <span>{pkg.diamonds.toLocaleString()}</span>
                      </span>
                      {pkg.badge && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#34D399]">
                          {pkg.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-[#DDD3F3]">{pkg.label}</p>
                    <p className="text-lg font-extrabold text-[#FFF7D6] tabular-nums">
                      ₱{pkg.amountPhp.toLocaleString()}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="tno-card-owner-glow p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative z-10 space-y-0.5">
                <p className="text-xs text-[#C4B5FD]">Selected Package</p>
                <p className="text-base font-bold text-[#FFF7D6] tabular-nums">
                  {selectedPkg?.diamonds.toLocaleString()} Diamonds · ₱{selectedPkg?.amountPhp.toLocaleString()} PHP
                </p>
              </div>
              <button
                type="button"
                disabled={checkoutLoading || verifyLoading}
                onClick={handleCheckout}
                className="relative z-10 inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-full bg-gradient-to-r from-[#0284C7] to-[#2563EB] hover:from-[#0369A1] hover:to-[#1D4ED8] text-xs sm:text-sm font-bold text-white shadow-[0_6px_22px_rgba(37,99,235,0.45)] cursor-pointer disabled:opacity-60"
              >
                {checkoutLoading ? (
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <CreditCard size={16} aria-hidden="true" />
                )}
                <span>
                  {checkoutLoading
                    ? 'Creating PayMongo Session...'
                    : `Pay ₱${selectedPkg?.amountPhp.toLocaleString() ?? ''} with GCash`}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* HISTORY TAB */}
        {tab === 'history' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="tno-card-role-frame p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-bold text-[#F8F5FF] flex items-center gap-2">
                  <History size={16} className="text-[#F4D06F]" aria-hidden="true" />
                  <span>Transaction History</span>
                </h2>
                <span className="text-xs text-[#9E8EC4] tabular-nums">
                  {transactions.length} entries
                </span>
              </div>

              {transactions.length > 0 ? (
                <div className="space-y-2 max-h-[420px] overflow-y-auto overscroll-contain pr-1">
                  {transactions.slice(0, txLimit).map((tx) => {
                    const isPositive = tx.amountDiamonds >= 0;
                    return (
                      <div
                        key={tx.id}
                        className="hiraya-cv-auto p-3 rounded-xl bg-[#0D0521] border border-[#3D1F6E] flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                              isPositive
                                ? 'bg-[#064E3B]/60 text-[#34D399]'
                                : 'bg-[#4C1D95]/60 text-[#F4D06F]'
                            }`}
                          >
                            {isPositive ? (
                              <ArrowDownLeft size={14} aria-hidden="true" />
                            ) : (
                              <ArrowUpRight size={14} aria-hidden="true" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#F8F5FF] truncate">
                              {tx.title}
                            </p>
                            <p className="text-[11px] text-[#9E8EC4] truncate">
                              {tx.createdAtIso
                                ? new Date(tx.createdAtIso).toLocaleString()
                                : 'Recorded'}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-xs sm:text-sm font-bold tabular-nums shrink-0 ${
                            isPositive ? 'text-[#34D399]' : 'text-[#F87171]'
                          }`}
                        >
                          {isPositive ? '+' : ''}
                          {tx.amountDiamonds.toLocaleString()} 💎
                        </span>
                      </div>
                    );
                  })}
                  {transactions.length > txLimit && (
                    <button
                      type="button"
                      onClick={() => setTxLimit((prev) => prev + WALLET_LIST_STEP)}
                      className="w-full py-2 rounded-xl bg-[#160931] border border-[#F4D06F]/35 text-[11px] font-semibold text-[#F4D06F] cursor-pointer"
                    >
                      Show More ({transactions.length - txLimit} more)
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#9E8EC4] py-6 text-center">
                  No wallet transactions recorded yet.
                </p>
              )}
            </div>

            <div className="tno-card-role-frame p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-bold text-[#F8F5FF] flex items-center gap-2">
                  <Coins size={16} className="text-[#38BDF8]" aria-hidden="true" />
                  <span>PayMongo Orders</span>
                </h2>
                <span className="text-xs text-[#9E8EC4] tabular-nums">
                  {rechargeOrders.length} orders
                </span>
              </div>

              {rechargeOrders.length > 0 ? (
                <div className="space-y-2 max-h-[420px] overflow-y-auto overscroll-contain pr-1">
                  {rechargeOrders.slice(0, orderLimit).map((ord) => (
                    <div
                      key={ord.id}
                      className="hiraya-cv-auto p-3 rounded-xl bg-[#0D0521] border border-[#3D1F6E] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-bold text-[#F8F5FF] tabular-nums">
                          +{ord.diamonds.toLocaleString()} 💎 · ₱{ord.amountPhp.toLocaleString()}
                        </p>
                        <p className="text-[11px] text-[#9E8EC4] truncate">
                          {ord.id} · {ord.status.toUpperCase()}
                        </p>
                      </div>
                      {ord.status === 'pending' ? (
                        <button
                          type="button"
                          disabled={verifyLoading}
                          onClick={() => handleManualVerifyOrder(ord)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-full bg-[#180A36] border border-[#38BDF8]/50 text-[11px] font-semibold text-[#38BDF8] cursor-pointer"
                        >
                          <RefreshCw size={11} aria-hidden="true" />
                          <span>Verify</span>
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-[#34D399]">
                          Paid
                        </span>
                      )}
                    </div>
                  ))}
                  {rechargeOrders.length > orderLimit && (
                    <button
                      type="button"
                      onClick={() => setOrderLimit((prev) => prev + WALLET_LIST_STEP)}
                      className="w-full py-2 rounded-xl bg-[#160931] border border-[#F4D06F]/35 text-[11px] font-semibold text-[#F4D06F] cursor-pointer"
                    >
                      Show More ({rechargeOrders.length - orderLimit} more)
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#9E8EC4] py-6 text-center">
                  No PayMongo recharge orders yet.
                </p>
              )}
            </div>
          </div>
        )}

        {/* CREATOR CASHOUT TAB */}
        {tab === 'cashout' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <form
              onSubmit={handleWithdrawalSubmit}
              autoComplete="off"
              className="lg:col-span-6 tno-card-role-frame p-4 sm:p-5 space-y-3.5"
            >
              <div>
                <h2 className="text-base font-bold text-[#F4D06F]">
                  Withdraw Creator Earnings via GCash
                </h2>
                <p className="text-xs text-[#B9A9DA]">
                  Minimum 500 earned Beans. Available:{' '}
                  <strong className="inline-flex items-center gap-1 text-[#FDE68A] tabular-nums">
                    <BeanIcon size={12} />
                    {wallet.earningsDiamonds.toLocaleString()} Beans
                  </strong>{' '}
                  (est. ₱{Math.round(wallet.earningsDiamonds * 0.45).toLocaleString()}).
                </p>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#DDD3F3]">
                  Beans to Cash Out *
                </label>
                <input
                  type="number"
                  min={500}
                  step={50}
                  required
                  {...NO_AUTOFILL_INPUT_PROPS}
                  value={wdDiamonds}
                  onChange={(e) => setWdDiamonds(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs sm:text-sm rounded-xl bg-[#0D0521] border border-[#7C3AED]/45 text-[#F8F5FF]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#DDD3F3]">
                  GCash Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  {...NO_AUTOFILL_INPUT_PROPS}
                  name="hiraya_gcash_ref"
                  value={wdGcashNumber}
                  onChange={(e) => setWdGcashNumber(e.target.value)}
                  placeholder="09171234567"
                  className="w-full px-3 py-2.5 text-xs sm:text-sm rounded-xl bg-[#0D0521] border border-[#7C3AED]/45 text-[#F8F5FF]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#DDD3F3]">
                  GCash Account Full Name *
                </label>
                <input
                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                  name="hiraya_gcash_holder"
                  required
                  value={wdAccountName}
                  onChange={(e) => setWdAccountName(e.target.value)}
                  placeholder="Juan Dela Cruz"
                  className="w-full px-3 py-2.5 text-xs sm:text-sm rounded-xl bg-[#0D0521] border border-[#7C3AED]/45 text-[#F8F5FF]"
                />
              </div>

              <button
                type="submit"
                disabled={wdBusy || !myAccount}
                className="w-full tno-nav-active py-2.5 min-h-[44px] rounded-full text-xs sm:text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {wdBusy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                <span>Submit GCash Cashout Request</span>
              </button>
            </form>

            <div className="lg:col-span-6 tno-card-role-frame p-4 sm:p-5 space-y-3">
              <h2 className="text-base font-bold text-[#F8F5FF]">
                Withdrawal Requests
              </h2>
              {withdrawals.length > 0 ? (
                <div className="space-y-2 max-h-[380px] overflow-y-auto overscroll-contain pr-1">
                  {withdrawals.slice(0, wdLimit).map((wd) => (
                    <div
                      key={wd.id}
                      className="hiraya-cv-auto p-3 rounded-xl bg-[#0D0521] border border-[#3D1F6E] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#F4D06F] tabular-nums">
                          {wd.diamonds.toLocaleString()} 💎 (est. ₱{wd.phpEstimate.toLocaleString()})
                        </span>
                        <span className="text-[11px] font-bold uppercase text-[#C084FC]">
                          {wd.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#DDD3F3]">
                        GCash: {wd.gcashNumber} · {wd.accountName}
                      </p>
                      {wd.adminNote && (
                        <p className="text-[11px] text-[#34D399]">
                          Admin note: {wd.adminNote}
                        </p>
                      )}
                    </div>
                  ))}
                  {withdrawals.length > wdLimit && (
                    <button
                      type="button"
                      onClick={() => setWdLimit((prev) => prev + WALLET_LIST_STEP)}
                      className="w-full py-2 rounded-xl bg-[#160931] border border-[#F4D06F]/35 text-[11px] font-semibold text-[#F4D06F] cursor-pointer"
                    >
                      Show More ({withdrawals.length - wdLimit} more)
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#9E8EC4] py-6 text-center">
                  No creator cashout requests submitted yet.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
});
