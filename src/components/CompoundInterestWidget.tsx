'use client';

import React, { useState, useMemo, useEffect, useCallback, Suspense, useRef } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useFinancial } from '../context/FinancialContext';
import { cn } from '../lib/utils';
import { XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area, ReferenceLine, Label, ReferenceArea } from 'recharts';
import { Calculator, Settings, ChevronDown, ChevronUp, DollarSign, Target, Percent, BarChart3, Table as TableIcon, ChevronLeft, ChevronRight, User, Flag, Trophy, Clock, Zap } from 'lucide-react';

const FREQUENCIES = {
  weekly: 52,
  biweekly: 26,
  monthly: 12,
  annually: 1,
};

// Requested high-level milestones
const VELOCITY_MILESTONES = [
    100000, 500000, 1000000, 2000000, 3000000, 4000000, 5000000, 10000000
];

type Frequency = keyof typeof FREQUENCIES;

function CompoundInterestContent() {
  const { stats } = useFinancial();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const [viewMode, setViewMode] = useState<'chart' | 'table' | 'milestones'>('chart');
  const [currentPage, setCurrentPage] = useState(0);
  const itemsPerPage = 10;
  const [showYearlyAdjustments, setShowYearlyAdjustments] = useState(false);

  const updateQuery = useCallback((params: Record<string, string | number | boolean | null>) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const current = new URLSearchParams(Array.from(searchParams.entries()));
      let hasChanged = false;
      Object.entries(params).forEach(([key, value]) => {
        const stringValue = (value === null || value === undefined || value === false || value === '') ? null : String(value);
        if (current.get(key) !== stringValue) {
          if (stringValue === null) current.delete(key);
          else current.set(key, stringValue);
          hasChanged = true;
        }
      });
      if (hasChanged) {
        const query = current.toString();
        const url = query ? `${pathname}?${query}` : pathname;
        router.replace(url, { scroll: false });
      }
    }, 500);
  }, [searchParams, router, pathname]);

  useEffect(() => {
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  const [currentAge, setCurrentAge] = useState<number>(() => Number(searchParams.get('age')) || 30);
  const [displayCurrentAge, setDisplayCurrentAge] = useState<string>(String(Number(searchParams.get('age')) || 30));
  const [targetAge, setTargetAge] = useState<number>(() => Number(searchParams.get('ta')) || 60);
  const [displayTargetAge, setDisplayTargetAge] = useState<string>(String(Number(searchParams.get('ta')) || 60));
  const [manualStopAge, setManualStopAge] = useState<number | null>(() => {
    const val = searchParams.get('sa');
    return val !== null ? Number(val) : null;
  });
  const [displayStopAge, setDisplayStopAge] = useState<string>(searchParams.get('sa') || '');
  const [manualRetireAge, setManualRetireAge] = useState<number | null>(() => {
    const val = searchParams.get('ra');
    return val !== null ? Number(val) : null;
  });
  const [displayRetireAge, setDisplayRetireAge] = useState<string>(searchParams.get('ra') || '');

  const retireAge = Math.max(currentAge, manualRetireAge !== null ? manualRetireAge : targetAge);
  const stopAge = Math.max(currentAge, Math.min(manualStopAge !== null ? manualStopAge : targetAge, retireAge));
  const totalYears = useMemo(() => Math.max(0, targetAge - currentAge), [targetAge, currentAge]);

  const [initialPrincipal, setInitialPrincipal] = useState<number>(() => Number(searchParams.get('p')) || 10000);
  const [displayPrincipal, setDisplayPrincipal] = useState<string>(String(Number(searchParams.get('p')) || 10000));
  const [returnRate, setReturnRate] = useState<number>(() => Number(searchParams.get('r')) || 7);
  const [displayReturnRate, setDisplayReturnRate] = useState<string>(String(Number(searchParams.get('r')) || 7));
  const [manualBaseContribution, setManualBaseContribution] = useState<number | null>(() => {
    const val = searchParams.get('c');
    return val !== null ? Number(val) : null;
  });
  const baseContribution = manualBaseContribution !== null ? manualBaseContribution : Math.round(stats.totalBalance * 100) / 100;
  const [displayBaseContribution, setDisplayBaseContribution] = useState<string>(String(baseContribution));
  const [frequency, setFrequency] = useState<Frequency>(() => (searchParams.get('f') as Frequency) || 'monthly');
  const [yearlyOverrides, setYearlyOverrides] = useState<Record<number, number>>({});

  const [targetAnnualSpend, setTargetAnnualSpend] = useState<number>(() => Number(searchParams.get('tas')) || 100000);
  const [displayAnnualSpend, setDisplayAnnualSpend] = useState<string>(String(Number(searchParams.get('tas')) || 100000));
  const [swr, setSwr] = useState<number>(() => Number(searchParams.get('swr')) || 4);
  const [displaySwr, setDisplaySwr] = useState<string>(String(Number(searchParams.get('swr')) || 4));

  const fireNumber = useMemo(() => {
    const spend = targetAnnualSpend || 0;
    const rate = swr || 4;
    return (spend / (rate / 100));
  }, [targetAnnualSpend, swr]);

  const [displayFireNumber, setDisplayFireNumber] = useState<string>(String(Math.round(fireNumber)));

  useEffect(() => { setDisplayAnnualSpend(String(Math.round(targetAnnualSpend))); }, [targetAnnualSpend]);
  useEffect(() => { setDisplaySwr(String(swr)); }, [swr]);
  useEffect(() => { setDisplayFireNumber(String(Math.round(fireNumber))); }, [fireNumber]);

  useEffect(() => {
    updateQuery({ age: currentAge, ta: targetAge, sa: manualStopAge, ra: manualRetireAge, p: initialPrincipal, r: returnRate, c: manualBaseContribution, f: frequency, tas: Math.round(targetAnnualSpend), swr: swr });
  }, [currentAge, targetAge, manualStopAge, manualRetireAge, initialPrincipal, returnRate, manualBaseContribution, frequency, targetAnnualSpend, swr, updateQuery]);

  useEffect(() => { setCurrentPage(0); }, [totalYears]);

  const chartData = useMemo(() => {
    let currentBalance = Math.max(0, initialPrincipal || 0);
    let totalContributions = Math.max(0, initialPrincipal || 0);
    const data = [];
    data.push({ year: 0, age: currentAge, balance: currentBalance, contributions: totalContributions, interest: 0, yearlyInterest: 0, fireGoal: Math.round(fireNumber) });
    const ratePerPeriod = (returnRate || 0) / 100 / FREQUENCIES[frequency];
    const simulationYears = Math.max(totalYears, 100 - currentAge);
    for (let y = 1; y <= simulationYears; y++) {
      const periodsThisYear = FREQUENCIES[frequency];
      const age = currentAge + y;
      const isContributing = age <= stopAge;
      const isDrawdownActive = age > retireAge;
      let basePeriodic = 0;
      if (isDrawdownActive && targetAnnualSpend > 0) basePeriodic = -(targetAnnualSpend / periodsThisYear);
      else if (isContributing) basePeriodic = (baseContribution || 0);
      const periodicContribution = yearlyOverrides[y] !== undefined ? yearlyOverrides[y] : basePeriodic;
      let interestThisYear = 0;
      for (let p = 0; p < periodsThisYear; p++) {
        const interestThisPeriod = currentBalance * ratePerPeriod;
        interestThisYear += interestThisPeriod;
        const balanceBeforePeriodic = currentBalance + interestThisPeriod;
        currentBalance = Math.max(0, balanceBeforePeriodic + periodicContribution);
        if (periodicContribution >= 0) totalContributions += periodicContribution;
        else {
          const withdrawalAmount = Math.abs(periodicContribution);
          const currentInterestAccumulated = balanceBeforePeriodic - totalContributions;
          if (currentInterestAccumulated > 0) {
            const principalHit = Math.max(0, withdrawalAmount - currentInterestAccumulated);
            totalContributions = Math.max(0, totalContributions - principalHit);
          } else totalContributions = Math.max(0, totalContributions - withdrawalAmount);
        }
      }
      data.push({ year: y, age: age, balance: Math.round(currentBalance), contributions: Math.round(totalContributions), interest: Math.round(Math.max(0, currentBalance - totalContributions)), yearlyInterest: Math.round(interestThisYear), fireGoal: Math.round(fireNumber) });
    }
    return data;
  }, [initialPrincipal, totalYears, stopAge, retireAge, returnRate, baseContribution, frequency, yearlyOverrides, targetAnnualSpend, currentAge, fireNumber]);

  const filteredChartData = useMemo(() => chartData.filter(d => d.year <= totalYears), [chartData, totalYears]);

  const velocityData = useMemo(() => {
    const results = [];
    let lastPreciseYear = 0;
    
    for (const milestone of VELOCITY_MILESTONES) {
      if (milestone <= initialPrincipal) continue;
      
      const reachedIdx = chartData.findIndex(d => d.balance >= milestone);
      if (reachedIdx !== -1) {
        const reached = chartData[reachedIdx];
        const prev = chartData[reachedIdx - 1];
        
        let preciseYear = reached.year;
        // Linear interpolation to find the exact fraction of the year
        if (prev && reached.balance !== prev.balance) {
            const fraction = (milestone - prev.balance) / (reached.balance - prev.balance);
            preciseYear = prev.year + fraction;
        }

        const duration = preciseYear - lastPreciseYear;
        results.push({
          milestone: milestone >= 1000000 ? `$${milestone/1000000}M` : `$${milestone/1000}k`,
          years: duration,
          age: Math.round((currentAge + preciseYear) * 10) / 10,
          totalYear: preciseYear,
          isFIRE: milestone >= fireNumber
        });
        lastPreciseYear = preciseYear;
      }
    }
    return results;
  }, [chartData, initialPrincipal, fireNumber, currentAge]);

  const paginatedData = useMemo(() => {
    const tableData = filteredChartData.slice(1);
    const start = currentPage * itemsPerPage;
    return tableData.slice(start, start + itemsPerPage);
  }, [filteredChartData, currentPage]);

  const totalPages = Math.ceil((filteredChartData.length - 1) / itemsPerPage);

  const formatCurrency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

  const requiredContribution = useMemo(() => {
    const target = fireNumber;
    if (retireAge <= currentAge) return 0;
    const targetYear = Math.max(1, retireAge - currentAge);
    const n = Math.min(targetYear, stopAge - currentAge) * FREQUENCIES[frequency];
    const r = (returnRate || 0) / 100 / FREQUENCIES[frequency];
    const p = Math.max(0, initialPrincipal || 0);
    if (n === 0) return 0;
    if (r === 0) return (target - p) / n;
    const fvOfPrincipalAfterC = p * Math.pow(1 + r, n);
    const denominator = (Math.pow(1 + r, n) - 1) / r;
    const gapYears = Math.max(0, targetYear - (stopAge - currentAge));
    const finalGrowthFactor = Math.pow(1 + ((returnRate || 0) / 100), gapYears);
    const adjustedTarget = target / finalGrowthFactor;
    const needed = (adjustedTarget - fvOfPrincipalAfterC) / denominator;
    return Math.max(0, needed);
  }, [fireNumber, retireAge, currentAge, stopAge, frequency, returnRate, initialPrincipal]);

  const handleOverrideChange = (year: number, amount: string) => {
    if (amount === '') {
      const newOverrides = { ...yearlyOverrides };
      delete newOverrides[year];
      setYearlyOverrides(newOverrides);
      return;
    }
    const val = parseFloat(amount);
    if (!isNaN(val)) setYearlyOverrides({ ...yearlyOverrides, [year]: val });
  };

  const clearOverrides = () => setYearlyOverrides({});

  return (
    <div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-800/50 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-500/10 p-2 rounded-lg text-indigo-400">
            <Calculator size={20} />
          </div>
          <h3 className="text-xl font-bold text-slate-100">Financial Growth & FIRE</h3>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button onClick={() => setViewMode('chart')} className={cn("p-1.5 rounded-lg transition-all", viewMode === 'chart' ? "bg-indigo-600 text-white" : "text-slate-500 hover:text-slate-300")}><BarChart3 size={18} /></button>
            <button onClick={() => setViewMode('table')} className={cn("p-1.5 rounded-lg transition-all", viewMode === 'table' ? "bg-indigo-600 text-white" : "text-slate-500 hover:text-slate-300")}><TableIcon size={18} /></button>
            <button onClick={() => setViewMode('milestones')} className={cn("p-1.5 rounded-lg transition-all", viewMode === 'milestones' ? "bg-indigo-600 text-white" : "text-slate-500 hover:text-slate-300")}><Flag size={18} /></button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-1 space-y-5 max-h-[700px] overflow-y-auto pr-2 custom-scrollbar">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Current Age</label>
                <div className="relative">
                  <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input type="text" className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 pl-9 pr-3 text-slate-200 focus:outline-none focus:border-indigo-500" value={displayCurrentAge} placeholder="30" onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || /^\d+$/.test(val)) {
                      setDisplayCurrentAge(val);
                      const num = val === '' ? 0 : parseInt(val);
                      if (num <= 100) setCurrentAge(num);
                    }
                  }} onBlur={() => {
                    setDisplayCurrentAge(String(currentAge));
                    if (manualRetireAge !== null && manualRetireAge < currentAge) setManualRetireAge(currentAge);
                    if (manualStopAge !== null && manualStopAge < currentAge) setManualStopAge(currentAge);
                  }} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Balance at Age</label>
                <input type="text" className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-slate-200 focus:outline-none focus:border-indigo-500" value={displayTargetAge} placeholder="60" onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || /^\d+$/.test(val)) {
                      setDisplayTargetAge(val);
                      const num = val === '' ? 0 : parseInt(val);
                      if (num <= 100) setTargetAge(num);
                    }
                }} onBlur={() => setDisplayTargetAge(String(targetAge))} />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Current Holdings</label>
              <div className="relative">
                <DollarSign size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input type="text" className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 pl-9 pr-3 text-slate-200 focus:outline-none focus:border-indigo-500" value={displayPrincipal} placeholder="0" onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) {
                        setDisplayPrincipal(val);
                        setInitialPrincipal(val === '' ? 0 : parseFloat(val));
                    }
                }} onBlur={() => setDisplayPrincipal(initialPrincipal === 0 ? '' : String(initialPrincipal))} />
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Return Rate (%)</label>
                <div className="relative">
                  <Percent size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input type="text" className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-slate-200 focus:outline-none focus:border-indigo-500" value={displayReturnRate} placeholder="0" onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) {
                        setDisplayReturnRate(val);
                        const num = val === '' ? 0 : parseFloat(val);
                        if (num <= 100) setReturnRate(num);
                    }
                  }} onBlur={() => setDisplayReturnRate(String(returnRate))} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Stop Contrib Age</label>
                <input type="text" className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-slate-200 focus:outline-none focus:border-indigo-500" value={displayStopAge} placeholder={retireAge.toString()} onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || /^\d+$/.test(val)) {
                        setDisplayStopAge(val);
                        const num = val === '' ? null : parseInt(val);
                        if (num === null || num <= 100) setManualStopAge(num);
                    }
                }} onBlur={() => {
                    const finalAge = manualStopAge === null ? null : Math.max(currentAge, manualStopAge);
                    if (finalAge !== manualStopAge) setManualStopAge(finalAge);
                    setDisplayStopAge(finalAge === null ? '' : String(finalAge));
                }} />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Periodic Contribution</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <DollarSign size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input type="text" className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 pl-9 pr-3 text-slate-200 focus:outline-none focus:border-indigo-500" value={displayBaseContribution} placeholder="0" onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) {
                        setDisplayBaseContribution(val);
                        setManualBaseContribution(val === '' ? 0 : parseFloat(val));
                    }
                  }} onBlur={() => setDisplayBaseContribution(String(baseContribution))} />
                </div>
                <select className="bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-slate-200 focus:outline-none focus:border-indigo-500" value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
                  <option value="weekly">Weekly</option>
                  <option value="biweekly">Bi-weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="annually">Annually</option>
                </select>
              </div>
            </div>

            <div className="p-4 bg-orange-500/5 border border-orange-500/10 rounded-2xl space-y-4">
              <div className="flex items-center gap-2 text-orange-400 font-bold text-sm uppercase tracking-widest"><Target size={16} /> FIRE Strategy</div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Annual Spend</label>
                  <div className="relative">
                    <DollarSign size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input type="text" className="w-full bg-slate-950 border border-slate-800 rounded-lg py-1.5 pl-8 pr-3 text-sm text-slate-200 focus:outline-none focus:border-orange-500/50" value={displayAnnualSpend} placeholder="0" onChange={(e) => {
                        const val = e.target.value;
                        if (val === '' || /^\d+$/.test(val)) {
                            setDisplayAnnualSpend(val);
                            setTargetAnnualSpend(val === '' ? 0 : parseInt(val));
                        }
                    }} onBlur={() => setDisplayAnnualSpend(String(Math.round(targetAnnualSpend)))} />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">SWR (%)</label>
                  <input type="text" className="w-full bg-slate-950 border border-orange-500/20 rounded-lg py-1.5 px-3 text-sm text-slate-200 focus:outline-none focus:border-orange-500/50" value={displaySwr} placeholder="0" onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) {
                        setDisplaySwr(val);
                        const num = val === '' ? 0 : parseFloat(val);
                        if (num <= 100) setSwr(num);
                    }
                  }} onBlur={() => setDisplaySwr(String(swr))} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-orange-500/10 items-center">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Target Net Worth</label>
                  <div className="relative">
                    <DollarSign size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-600" />
                    <input type="text" className="w-full bg-slate-950 border border-orange-500/20 rounded-lg py-1 pl-6 pr-1 text-sm font-black text-orange-400 focus:outline-none" value={displayFireNumber} placeholder="0" onChange={(e) => {
                        const val = e.target.value;
                        if (val === '' || /^\d+$/.test(val)) {
                            setDisplayFireNumber(val);
                            const newNW = val === '' ? 0 : parseFloat(val);
                            const currentSWR = swr || 4;
                            setTargetAnnualSpend(Math.round(newNW * (currentSWR / 100)));
                        }
                    }} onBlur={() => setDisplayFireNumber(String(Math.round(fireNumber)))} />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Retire Age</label>
                  <input type="text" className="w-full bg-slate-950 border border-orange-500/20 rounded-lg py-1 pl-2 pr-2 text-sm text-slate-200 focus:outline-none focus:border-orange-500/50" value={displayRetireAge} placeholder={targetAge.toString()} onChange={(e) => {
                      const val = e.target.value;
                      if (val === '' || /^\d+$/.test(val)) {
                          setDisplayRetireAge(val);
                          const num = val === '' ? null : parseInt(val);
                          if (num === null || num <= 100) setManualRetireAge(num);
                      }
                  }} onBlur={() => {
                      const finalAge = manualRetireAge === null ? null : Math.max(currentAge, manualRetireAge);
                      if (finalAge !== manualRetireAge) setManualRetireAge(finalAge);
                      setDisplayRetireAge(finalAge === null ? '' : String(finalAge));
                  }} />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800">
            <button onClick={() => setShowYearlyAdjustments(!showYearlyAdjustments)} className="flex items-center justify-between w-full text-sm font-medium text-indigo-400 hover:text-indigo-300 transition-colors">
              <span className="flex items-center gap-2"><Settings size={16} />Adjust Specific Years</span>
              {showYearlyAdjustments ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {showYearlyAdjustments && (
              <div className="mt-4 space-y-2 pr-2">
                <div className="flex justify-end mb-2"><button onClick={clearOverrides} className="text-xs text-slate-500 hover:text-rose-400 transition-colors">Clear All</button></div>
                {Array.from({ length: Math.max(1, totalYears || 0) }).map((_, i) => {
                  const year = i + 1;
                  const age = currentAge + year;
                  const isOverridden = yearlyOverrides[year] !== undefined;
                  const isPostRetirement = age > stopAge;
                  const overrideVal = isOverridden ? yearlyOverrides[year] : 0;
                  const isDrawdownActive = age > retireAge;
                  let placeholder = baseContribution.toString();
                  if (isDrawdownActive && targetAnnualSpend > 0) placeholder = `-${(targetAnnualSpend/FREQUENCIES[frequency]).toFixed(0)}`;
                  else if (isPostRetirement) placeholder = "0";
                  return (
                    <div key={year} className="flex items-center justify-between gap-3 text-sm">
                      <span className={cn("text-slate-400 w-16", isDrawdownActive && "text-rose-400/80 italic")}>Age {age}</span>
                      <div className="relative flex-1">
                        <DollarSign size={14} className={`absolute left-2 top-1/2 -translate-y-1/2 ${isOverridden ? 'text-indigo-400' : 'text-slate-600'}`} />
                        <input type="number" placeholder={placeholder} value={isOverridden && overrideVal !== 0 ? overrideVal : (isOverridden && overrideVal === 0 ? '0' : '')} onChange={(e) => handleOverrideChange(year, e.target.value)} className={cn("w-full bg-slate-950 border rounded-lg py-1 pl-7 pr-2 focus:outline-none focus:border-indigo-500 text-sm", isOverridden ? "border-indigo-500 text-indigo-200" : "border-slate-800 text-slate-400", (isPostRetirement || isDrawdownActive) && !isOverridden && "opacity-50")} />
                      </div>
                      <span className="text-xs text-slate-600 w-16 text-right">/{frequency.replace('ly', '')}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 shadow-inner">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Projected Balance at Age {targetAge || 0}</p>
              <h4 className="text-2xl font-black text-emerald-400">{formatCurrency(chartData[chartData.length - 1]?.balance || 0)}</h4>
              <p className="text-xs text-slate-500 mt-1">Interest: <span className="text-indigo-400">+{formatCurrency(chartData[chartData.length - 1]?.interest || 0)}</span></p>
            </div>
            <div className="bg-orange-500/5 p-4 rounded-2xl border border-orange-500/20 shadow-inner">
              <p className="text-[10px] font-bold text-orange-500/60 uppercase tracking-widest mb-1">Required for FIRE by Age {retireAge || 0}</p>
              <h4 className="text-2xl font-black text-orange-400">{formatCurrency(requiredContribution)}</h4>
              <p className="text-xs text-slate-500 mt-1">per <span className="text-slate-400">{frequency.replace('ly', '')}</span> (until age {stopAge})</p>
            </div>
          </div>

          <div className="flex-1 min-h-[450px] bg-slate-950/30 p-4 rounded-2xl border border-slate-800/50 flex flex-col overflow-hidden shadow-inner">
            {viewMode === 'chart' && (
              <div className="flex-1" style={{ minWidth: 0 }}>
                {totalYears <= 0 ? (
                  <div className="w-full h-full flex items-center justify-center text-slate-500 font-bold uppercase tracking-widest text-xs">
                    Target age must be greater than current age
                  </div>
                ) : (
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={400}>
                  <AreaChart data={filteredChartData} margin={{ top: 30, right: 10, left: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#34d399" stopOpacity={0.3}/><stop offset="95%" stopColor="#34d399" stopOpacity={0}/></linearGradient>
                      <linearGradient id="colorContributions" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/><stop offset="95%" stopColor="#6366f1" stopOpacity={0}/></linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis dataKey="age" stroke="#475569" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${value}`} label={{ value: 'Age', position: 'insideBottomRight', offset: -5, fill: '#475569', fontSize: 12, fontWeight: 'bold' }} />
                    <YAxis stroke="#475569" fontSize={12} tickLine={false} axisLine={false} domain={[0, (dataMax: number) => Math.max(dataMax || 100, fireNumber * 1.1)]} tickFormatter={(value) => `$${value >= 1000 ? (value / 1000).toFixed(0) + 'k' : value}`} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '0.75rem', color: '#f8fafc' }} itemStyle={{ fontSize: '0.875rem', fontWeight: 600 }} formatter={(value: any, name: any) => [formatCurrency(Number(value || 0)), String(name || '')]} labelFormatter={(label) => `Age ${label}`} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '20px' }} />
                    <Area type="monotone" dataKey="contributions" name="Principal & Contributions" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorContributions)" />
                    <Area type="monotone" dataKey="balance" name="Total Balance" stroke="#34d399" strokeWidth={2} fillOpacity={1} fill="url(#colorBalance)" />
                    <Area type="monotone" dataKey="fireGoal" name="FIRE Goal" stroke="#fb923c" strokeWidth={0.01} fillOpacity={0} fill="none" legendType="none" />
                    {stopAge > currentAge && stopAge < targetAge && (<ReferenceLine x={stopAge} stroke="#475569" strokeDasharray="3 3"><Label position="top" value="Stop Contrib" fill="#475569" fontSize={10} fontWeight="bold" /></ReferenceLine>)}
                    {retireAge > currentAge && retireAge <= targetAge && (<ReferenceLine x={retireAge} stroke="#f43f5e" strokeDasharray="3 3"><Label position="top" value="Start Drawdown" fill="#f43f5e" fontSize={10} fontWeight="bold" /></ReferenceLine>)}
                    <ReferenceLine y={fireNumber} stroke="#fb923c" strokeDasharray="5 5" strokeWidth={2}><Label position="right" value="FIRE" fill="#fb923c" fontSize={10} fontWeight="bold" offset={10} /></ReferenceLine>
                  </AreaChart>
                </ResponsiveContainer>
                )}
              </div>
            )}

            {viewMode === 'table' && (
              <>
                <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                  <table className="w-full text-left text-sm table-fixed">
                    <thead className="sticky top-0 bg-slate-950/90 backdrop-blur-sm z-10 text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-800">
                      <tr>
                        <th className="py-3 px-2 w-[20%]">Age</th>
                        <th className="py-3 px-2 w-[20%]">Yearly Int.</th>
                        <th className="py-3 px-2 w-[20%]">Total Int.</th>
                        <th className="py-3 px-2 w-[20%]">Total Contrib.</th>
                        <th className="py-3 px-2 w-[20%] text-right">Total Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50">
                      {paginatedData.map((row) => (
                        <tr key={row.age} className="hover:bg-slate-800/20 transition-colors">
                          <td className="py-3 px-2 font-bold text-slate-400 truncate">Age {row.age}</td>
                          <td className="py-3 px-2 text-indigo-400/80 font-mono truncate">+{formatCurrency(row.yearlyInterest)}</td>
                          <td className="py-3 px-2 text-indigo-400 font-mono truncate">{formatCurrency(row.interest)}</td>
                          <td className="py-3 px-2 text-slate-400 font-mono truncate">{formatCurrency(row.contributions)}</td>
                          <td className="py-3 px-2 text-right text-emerald-400 font-black font-mono text-base truncate">{formatCurrency(row.balance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {totalPages > 1 && (
                  <div className="mt-4 flex items-center justify-between p-2 border-t border-slate-800">
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Page {currentPage + 1} of {totalPages}</p>
                    <div className="flex gap-3">
                      <button onClick={() => setCurrentPage(prev => Math.max(0, prev - 1))} disabled={currentPage === 0} className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed transition-all"><ChevronLeft size={16} /></button>
                      <button onClick={() => setCurrentPage(prev => Math.min(totalPages - 1, prev + 1))} disabled={currentPage === totalPages - 1} className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed transition-all"><ChevronRight size={16} /></button>
                    </div>
                  </div>
                )}
              </>
            )}

            {viewMode === 'milestones' && (
              <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar p-2">
                <div className="relative w-full h-full min-h-[600px] mt-4">
                  {/* Title & Info */}
                  <div className="mb-10 space-y-1 text-center">
                    <h4 className="text-2xl font-black text-slate-100 flex items-center justify-center gap-3">
                        <Zap className="text-emerald-400 fill-emerald-400" size={28} />
                        Financial Milestones
                    </h4>
                    <p className="text-xs text-slate-500 font-medium tracking-wide uppercase tracking-[0.2em]">Visualizing compounding velocity and achievement speed</p>
                  </div>

                  <ResponsiveContainer width="100%" height={400}>
                    <AreaChart data={chartData.filter(d => d.balance <= 11000000)} margin={{ top: 40, right: 60, left: 10, bottom: 20 }}>
                      <defs>
                        <linearGradient id="milestoneGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                      <XAxis dataKey="year" type="number" domain={[0, 'dataMax']} stroke="#475569" fontSize={11} tickLine={false} axisLine={true} label={{ value: 'Years Saving', position: 'insideBottom', offset: -10, fill: '#475569', fontSize: 10, fontWeight: 'bold' }} />
                      <YAxis hide domain={[0, 11000000]} />
                      
                      <Area type="monotone" dataKey="balance" stroke="#10b981" strokeWidth={4} fill="url(#milestoneGradient)" animationDuration={2000} dot={false} />
                      
                      {velocityData.filter(v => v.totalYear > 0).map((v, idx) => {
                        const prevX = idx === 0 ? 0 : velocityData[idx-1].totalYear;
                        return (
                          <React.Fragment key={v.milestone}>
                            <ReferenceLine x={v.totalYear} stroke="#334155" strokeDasharray="4 4">
                              <Label position="top" value={v.milestone} fill="#94a3b8" fontSize={10} fontWeight="black" offset={10} />
                            </ReferenceLine>
                            <ReferenceArea 
                              x1={prevX} 
                              x2={v.totalYear} 
                              fill="transparent"
                              ifOverflow="extendDomain"
                            >
                               <Label 
                                 position="insideBottom" 
                                 value={`${v.years.toFixed(2)}y`} 
                                 fill="#10b981" 
                                 fontSize={12} 
                                 fontWeight="black" 
                                 offset={15}
                               />
                            </ReferenceArea>
                          </React.Fragment>
                        );
                      })}
                    </AreaChart>
                  </ResponsiveContainer>

                  {/* Summary Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-12">
                     {velocityData.map((v, i) => (
                        <div key={v.milestone} className={cn("bg-slate-900 p-5 rounded-2xl border transition-all duration-500", v.isFIRE ? "bg-orange-500/10 border-orange-500/30" : "bg-slate-900 border-slate-800 hover:border-emerald-500/30 shadow-lg")}>
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                              {v.isFIRE ? <Trophy size={18} className="text-orange-400" /> : <Flag size={18} className="text-indigo-400" />}
                              <span className={cn("text-lg font-black", v.isFIRE ? "text-orange-400" : "text-slate-100")}>{v.milestone}</span>
                            </div>
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Age {v.age}</span>
                          </div>
                          <div className="space-y-1">
                             <div className="flex items-center gap-2 text-xs text-slate-400">
                                <Clock size={12} className="text-slate-600" />
                                <span>Took <span className="font-bold text-slate-200">{v.years.toFixed(2)} {v.years === 1 ? 'year' : 'years'}</span></span>
                             </div>
                             <div className="w-full bg-slate-950 h-1.5 rounded-full mt-3 overflow-hidden">
                                <div 
                                  className={cn("h-full transition-all duration-1000", v.isFIRE ? "bg-orange-500" : "bg-indigo-500")} 
                                  style={{ width: `${Math.max(5, 100 - (v.years * 5))}%` }} 
                                />
                             </div>
                          </div>
                        </div>
                     ))}
                  </div>

                  {velocityData.length === 0 && (
                    <div className="h-full flex items-center justify-center text-slate-500 font-bold uppercase tracking-widest text-xs">
                      No milestones reached yet with current settings
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CompoundInterestWidget() {
  return (
    <Suspense fallback={<div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-800/50 h-96 animate-pulse" />}>
      <CompoundInterestContent />
    </Suspense>
  );
}
