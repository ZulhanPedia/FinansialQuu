import {
  BudgetItem,
  Category,
  DebtRecord,
  FinanceState,
  RecurringItem,
  SavingsGoal,
  Transaction,
  Wallet,
  WishlistItem,
} from '../types/finance';
import { formatIDR, generateId, toHHMM, toISODate } from '../utils/format';
import { ParsedQuickCommand } from './quickCommandParser';

export interface ExecuteQuickCommandOptions {
  entryDate?: Date;
  overrideWalletId?: string;
  overrideToWalletId?: string;
  overridePersonName?: string;
  overrideGoalName?: string;
  overrideUpdateWallet?: boolean;
  sourceLabel?: string;
}

export interface ExecuteQuickCommandResult {
  ok: boolean;
  nextState: FinanceState;
  message: string;
  shouldSync: boolean;
}

function resolveOrCreateWallet(
  wallets: Wallet[],
  explicitId: string | undefined,
  suggested: ParsedQuickCommand['suggestedWallet'],
  noteText: string
): { wallets: Wallet[]; walletId: string } {
  let nextWallets = wallets;
  if (explicitId) {
    const exists = nextWallets.find((w) => w.id === explicitId);
    if (exists) return { wallets: nextWallets, walletId: exists.id };
  }
  if (suggested) {
    const byName = nextWallets.find(
      (w) => w.name.trim().toLowerCase() === suggested.name.trim().toLowerCase()
    );
    if (byName) return { wallets: nextWallets, walletId: byName.id };
    const created: Wallet = {
      id: generateId('w'),
      name: suggested.name,
      type: suggested.type,
      initialBalance: 0,
      excludeFromSpendable: false,
      color: suggested.color,
      note: noteText,
    };
    nextWallets = [...nextWallets, created];
    return { wallets: nextWallets, walletId: created.id };
  }
  if (nextWallets[0]?.id) {
    return { wallets: nextWallets, walletId: nextWallets[0].id };
  }
  const fallback: Wallet = {
    id: generateId('w'),
    name: 'Tunai',
    type: 'cash',
    initialBalance: 0,
    excludeFromSpendable: false,
    color: '#16A34A',
    note: noteText,
  };
  return { wallets: [fallback], walletId: fallback.id };
}

function resolveOrCreateCategory(
  categories: Category[],
  targetType: 'expense' | 'income',
  matchedCategoryId: string | undefined,
  suggested: ParsedQuickCommand['suggestedCategory']
): { categories: Category[]; categoryId: string } {
  if (matchedCategoryId) {
    const exists = categories.find((c) => c.id === matchedCategoryId);
    if (exists) return { categories, categoryId: exists.id };
  }
  const sameName = categories.find(
    (c) =>
      c.type === targetType &&
      c.name.trim().toLowerCase() === suggested.name.trim().toLowerCase()
  );
  if (sameName) return { categories, categoryId: sameName.id };
  const created: Category = {
    id: generateId('cat'),
    name: suggested.name,
    type: targetType,
    icon: suggested.icon,
    color: suggested.color,
  };
  return { categories: [...categories, created], categoryId: created.id };
}

function computeDueDate(base: Date, dueDay?: number): string {
  if (dueDay && dueDay >= 1 && dueDay <= 28) {
    const candidate = new Date(base.getFullYear(), base.getMonth(), dueDay);
    if (candidate.getTime() < base.getTime() - 86400000) {
      candidate.setMonth(candidate.getMonth() + 1);
    }
    return toISODate(candidate);
  }
  const plus30 = new Date(base);
  plus30.setDate(plus30.getDate() + 30);
  return toISODate(plus30);
}

export function executeQuickCommand(
  parsed: ParsedQuickCommand,
  state: FinanceState,
  options: ExecuteQuickCommandOptions = {}
): ExecuteQuickCommandResult {
  let entryDate =
    options.entryDate && !Number.isNaN(options.entryDate.getTime())
      ? options.entryDate
      : new Date();
  if (!options.entryDate && parsed.entryDate && /^\d{4}-\d{2}-\d{2}$/.test(parsed.entryDate)) {
    const [y, m, d] = parsed.entryDate.split('-').map(Number);
    const parsedLocal = new Date(y, m - 1, d, entryDate.getHours(), entryDate.getMinutes());
    if (!Number.isNaN(parsedLocal.getTime())) {
      entryDate = parsedLocal;
    }
  }
  const entryIso = entryDate.toISOString();
  const entryDateStr = toISODate(entryDate);
  const sourceLabel = options.sourceLabel || 'Catat Cepat';
  const walletNote = `Dibuat otomatis dari ${sourceLabel}`;

  if (!parsed.valid || parsed.amount <= 0) {
    return {
      ok: false,
      nextState: state,
      message: 'Nominal belum terbaca.',
      shouldSync: false,
    };
  }

  // 1. Atur Saldo Awal
  if (parsed.kind === 'initial_balance') {
    const fallbackName = parsed.suggestedWallet?.name || parsed.paymentMethod || 'Dompet Baru';
    const requestedId = options.overrideWalletId || parsed.matchedWalletId;
    const matchedExisting =
      state.wallets.find((w) => w.id === requestedId) ||
      state.wallets.find((w) => w.name.trim().toLowerCase() === fallbackName.trim().toLowerCase());

    if (matchedExisting) {
      return {
        ok: true,
        shouldSync: true,
        message: `Saldo awal ${matchedExisting.name} diatur ke ${formatIDR(parsed.amount)}.`,
        nextState: {
          ...state,
          wallets: state.wallets.map((w) =>
            w.id === matchedExisting.id ? { ...w, initialBalance: parsed.amount } : w
          ),
        },
      };
    }

    const newWallet: Wallet = {
      id: generateId('w'),
      name: fallbackName,
      type: parsed.suggestedWallet?.type || 'ewallet',
      initialBalance: parsed.amount,
      excludeFromSpendable: false,
      color: parsed.suggestedWallet?.color || '#2563EB',
      note: `Saldo awal dari ${sourceLabel}`,
    };
    return {
      ok: true,
      shouldSync: true,
      message: `Saldo awal ${newWallet.name} diatur ke ${formatIDR(parsed.amount)}.`,
      nextState: {
        ...state,
        wallets: [...state.wallets, newWallet],
      },
    };
  }

  // 2. Utang / Piutang Baru (+ opsional ubah saldo dompet, default NONAKTIF kecuali diaktifkan)
  if (parsed.kind === 'debt') {
    const debtKind = parsed.debtKind === 'receivable' ? 'receivable' : 'debt';
    const shouldUpdateWallet =
      options.overrideUpdateWallet !== undefined
        ? options.overrideUpdateWallet
        : Boolean(parsed.updateWallet);

    const wRes = resolveOrCreateWallet(
      state.wallets,
      options.overrideWalletId || parsed.matchedWalletId,
      parsed.suggestedWallet,
      walletNote
    );
    const walletObj = wRes.wallets.find((w) => w.id === wRes.walletId);
    const person =
      (options.overridePersonName ?? parsed.personName ?? '').trim() ||
      (debtKind === 'receivable' ? 'Peminjam' : walletObj?.name || 'Umum');

    const debtNoteBase = parsed.note || `Dari ${sourceLabel}`;
    const debtNote = debtNoteBase.includes(entryDateStr)
      ? debtNoteBase
      : `${debtNoteBase} · Tgl: ${entryDateStr}`;

    const debtId = generateId('debt');
    const newDebt: DebtRecord = {
      id: debtId,
      kind: debtKind,
      personName: person,
      totalAmount: parsed.amount,
      paidAmount: 0,
      dueDate: computeDueDate(entryDate, parsed.dueDay),
      walletId: wRes.walletId,
      note: debtNote,
      payments: [],
    };

    let nextCategories = state.categories;
    let nextTransactions = state.transactions;
    let nextQueue = state.syncQueue;

    if (shouldUpdateWallet && wRes.walletId) {
      const txType: 'income' | 'expense' = debtKind === 'receivable' ? 'expense' : 'income';
      const catRes = resolveOrCreateCategory(
        nextCategories,
        txType,
        undefined,
        debtKind === 'receivable'
          ? { name: 'Piutang', icon: 'coins', color: '#F59E0B' }
          : { name: 'Pinjaman Masuk', icon: 'coins', color: '#8B5CF6' }
      );
      nextCategories = catRes.categories;

      const txId = generateId('tx');
      const newTx: Transaction = {
        id: txId,
        type: txType,
        amount: parsed.amount,
        title: debtKind === 'receivable' ? `Piutang ke ${person}` : `Hutang dari ${person}`,
        paymentMethod: walletObj?.name,
        categoryId: catRes.categoryId,
        walletId: wRes.walletId,
        debtId,
        date: toISODate(entryDate),
        time: toHHMM(entryDate),
        note: parsed.note || `Otomatis dari ${sourceLabel}`,
        syncStatus: 'pending',
        updatedAt: entryIso,
      };
      nextTransactions = [newTx, ...nextTransactions];
      nextQueue = [
        {
          id: generateId('sq'),
          action: 'upsert_transaction' as const,
          entityId: txId,
          label: `${debtKind === 'receivable' ? 'Piutang' : 'Hutang'}: ${person} (${formatIDR(parsed.amount)})`,
          createdAt: entryIso,
        },
        ...nextQueue,
      ];
    }

    return {
      ok: true,
      shouldSync: true,
      message: `${debtKind === 'receivable' ? 'Piutang ke' : 'Hutang dari'} ${person} (${formatIDR(parsed.amount)}) dicatat${shouldUpdateWallet && walletObj ? ` & saldo ${walletObj.name} diperbarui` : ''}.`,
      nextState: {
        ...state,
        wallets: wRes.wallets,
        categories: nextCategories,
        debts: [newDebt, ...state.debts],
        transactions: nextTransactions,
        syncQueue: nextQueue,
      },
    };
  }

  // 3. Bayar Utang / Terima Pembayaran Piutang
  if (parsed.kind === 'debt_payment') {
    const debtKind = parsed.debtKind === 'receivable' ? 'receivable' : 'debt';
    const shouldUpdateWallet =
      options.overrideUpdateWallet !== undefined
        ? options.overrideUpdateWallet
        : Boolean(parsed.updateWallet);
    const rawPerson = (options.overridePersonName ?? parsed.personName ?? '').trim();
    const personLower = rawPerson.toLowerCase();

    const wRes = resolveOrCreateWallet(
      state.wallets,
      options.overrideWalletId || parsed.matchedWalletId,
      parsed.suggestedWallet,
      walletNote
    );
    const walletObj = wRes.wallets.find((w) => w.id === wRes.walletId);

    const openMatch =
      (personLower
        ? state.debts.find(
            (d) =>
              d.kind === debtKind &&
              d.paidAmount < d.totalAmount &&
              d.personName.trim().toLowerCase().includes(personLower)
          ) ||
          state.debts.find(
            (d) =>
              d.paidAmount < d.totalAmount &&
              d.personName.trim().toLowerCase().includes(personLower)
          )
        : undefined) ||
      (personLower
        ? state.debts.find(
            (d) => d.kind === debtKind && d.personName.trim().toLowerCase().includes(personLower)
          )
        : undefined);

    const resolvedKind = openMatch ? openMatch.kind : debtKind;
    const resolvedPerson = openMatch?.personName || rawPerson || 'Umum';
    const debtId = openMatch ? openMatch.id : generateId('debt');

    const nextDebts = openMatch
      ? state.debts.map((d) =>
          d.id === openMatch.id
            ? {
                ...d,
                paidAmount: Math.min(d.totalAmount, d.paidAmount + parsed.amount),
                payments: [
                  {
                    id: generateId('dp'),
                    date: toISODate(entryDate),
                    amount: parsed.amount,
                    walletId: wRes.walletId,
                    note: parsed.note || `Dari ${sourceLabel}`,
                  },
                  ...d.payments,
                ],
              }
            : d
        )
      : [
          {
            id: debtId,
            kind: resolvedKind,
            personName: resolvedPerson,
            totalAmount: parsed.amount,
            paidAmount: parsed.amount,
            dueDate: toISODate(entryDate),
            walletId: wRes.walletId,
            note: `Langsung lunas dari ${sourceLabel}`,
            payments: [
              {
                id: generateId('dp'),
                date: toISODate(entryDate),
                amount: parsed.amount,
                walletId: wRes.walletId,
                note: parsed.note || `Dari ${sourceLabel}`,
              },
            ],
          },
          ...state.debts,
        ];

    let nextCategories = state.categories;
    let nextTransactions = state.transactions;
    let nextQueue = state.syncQueue;

    if (shouldUpdateWallet && wRes.walletId) {
      const txType: 'income' | 'expense' = resolvedKind === 'receivable' ? 'income' : 'expense';
      const catRes = resolveOrCreateCategory(
        nextCategories,
        txType,
        undefined,
        resolvedKind === 'receivable'
          ? { name: 'Piutang', icon: 'coins', color: '#16A34A' }
          : { name: 'Bayar Hutang', icon: 'receipt', color: '#DC2626' }
      );
      nextCategories = catRes.categories;

      const txId = generateId('tx');
      const newTx: Transaction = {
        id: txId,
        type: txType,
        amount: parsed.amount,
        title:
          resolvedKind === 'receivable'
            ? `Terima Piutang ${resolvedPerson}`
            : `Bayar Hutang ${resolvedPerson}`,
        paymentMethod: walletObj?.name,
        categoryId: catRes.categoryId,
        walletId: wRes.walletId,
        debtId,
        date: toISODate(entryDate),
        time: toHHMM(entryDate),
        note: parsed.note || `Otomatis dari ${sourceLabel}`,
        syncStatus: 'pending',
        updatedAt: entryIso,
      };
      nextTransactions = [newTx, ...nextTransactions];
      nextQueue = [
        {
          id: generateId('sq'),
          action: 'upsert_transaction' as const,
          entityId: txId,
          label: `Pembayaran ${resolvedPerson} (${formatIDR(parsed.amount)})`,
          createdAt: entryIso,
        },
        ...nextQueue,
      ];
    }

    return {
      ok: true,
      shouldSync: true,
      message: openMatch
        ? `Pembayaran ${resolvedPerson} (${formatIDR(parsed.amount)}) dipotong dari sisa catatan.`
        : `Pembayaran ${resolvedPerson} (${formatIDR(parsed.amount)}) dicatat ke Utang & Piutang.`,
      nextState: {
        ...state,
        wallets: wRes.wallets,
        categories: nextCategories,
        debts: nextDebts,
        transactions: nextTransactions,
        syncQueue: nextQueue,
      },
    };
  }

  // 4. Tabungan & Target (Setor / Tarik + update saldo dompet)
  if (parsed.kind === 'savings') {
    const action = parsed.savingsAction === 'withdraw' ? 'withdraw' : 'deposit';
    const goalName = (options.overrideGoalName ?? parsed.goalName ?? 'Tabungan Umum').trim() || 'Tabungan Umum';
    const goalLower = goalName.toLowerCase();

    const wRes = resolveOrCreateWallet(
      state.wallets,
      options.overrideWalletId || parsed.matchedWalletId,
      parsed.suggestedWallet,
      walletNote
    );

    const existingGoal = state.goals.find(
      (g) =>
        g.name.trim().toLowerCase() === goalLower ||
        g.name.trim().toLowerCase().includes(goalLower) ||
        goalLower.includes(g.name.trim().toLowerCase())
    );

    if (action === 'withdraw') {
      if (!existingGoal) {
        return {
          ok: false,
          nextState: state,
          message: `Target tabungan "${goalName}" belum ditemukan.`,
          shouldSync: false,
        };
      }
      if (parsed.amount > existingGoal.currentAmount) {
        return {
          ok: false,
          nextState: state,
          message: `Saldo tabungan ${existingGoal.name} (${formatIDR(existingGoal.currentAmount)}) tidak cukup.`,
          shouldSync: false,
        };
      }
    }

    const goalId = existingGoal ? existingGoal.id : generateId('goal');
    const goalWalletId = existingGoal?.walletId || wRes.walletId;
    const deadlineDate = new Date(entryDate);
    deadlineDate.setFullYear(deadlineDate.getFullYear() + 1);

    const nextGoals: SavingsGoal[] = existingGoal
      ? state.goals.map((g) =>
          g.id === existingGoal.id
            ? {
                ...g,
                currentAmount:
                  action === 'deposit'
                    ? g.currentAmount + parsed.amount
                    : g.currentAmount - parsed.amount,
                deposits: [
                  {
                    id: generateId('dep'),
                    date: toISODate(entryDate),
                    amount: parsed.amount,
                    walletId: wRes.walletId,
                    kind: action,
                    note: parsed.note || `Dari ${sourceLabel}`,
                  },
                  ...g.deposits,
                ],
              }
            : g
        )
      : [
          ...state.goals,
          {
            id: goalId,
            name: goalName,
            targetAmount: Math.max(parsed.amount * 5, 100000),
            currentAmount: parsed.amount,
            deadline: toISODate(deadlineDate),
            walletId: goalWalletId,
            color: '#16A34A',
            note: `Dibuat otomatis dari ${sourceLabel}`,
            deposits: [
              {
                id: generateId('dep'),
                date: toISODate(entryDate),
                amount: parsed.amount,
                walletId: wRes.walletId,
                kind: 'deposit',
                note: parsed.note || `Dari ${sourceLabel}`,
              },
            ],
          },
        ];

    const txId = generateId('tx');
    const sourceWalletId = action === 'deposit' ? wRes.walletId : goalWalletId;
    const destWalletId = action === 'deposit' ? goalWalletId : wRes.walletId;
    const newTx: Transaction = {
      id: txId,
      type: 'transfer',
      amount: parsed.amount,
      title: `${action === 'withdraw' ? 'Tarik' : 'Nabung'} ${existingGoal?.name || goalName}`,
      categoryId: 'transfer',
      walletId: sourceWalletId,
      toWalletId: destWalletId,
      goalId,
      date: toISODate(entryDate),
      time: toHHMM(entryDate),
      note: parsed.note || `Dari ${sourceLabel}`,
      syncStatus: 'pending',
      updatedAt: entryIso,
    };

    return {
      ok: true,
      shouldSync: true,
      message: `${action === 'withdraw' ? 'Penarikan' : 'Setoran'} tabungan ${existingGoal?.name || goalName} (${formatIDR(parsed.amount)}) dicatat.`,
      nextState: {
        ...state,
        wallets: wRes.wallets,
        goals: nextGoals,
        transactions: [newTx, ...state.transactions],
        syncQueue: [
          {
            id: generateId('sq'),
            action: 'upsert_transaction' as const,
            entityId: txId,
            label: `${action === 'withdraw' ? 'Tarik' : 'Nabung'} ${existingGoal?.name || goalName} (${formatIDR(parsed.amount)})`,
            createdAt: entryIso,
          },
          ...state.syncQueue,
        ],
      },
    };
  }

  // 5. Rencana Belanja / Wishlist
  if (parsed.kind === 'wishlist') {
    const catRes = resolveOrCreateCategory(
      state.categories,
      'expense',
      parsed.matchedCategoryId,
      parsed.suggestedCategory
    );
    const chosenWalletId =
      options.overrideWalletId || parsed.matchedWalletId || state.wallets[0]?.id || undefined;
    const newItem: WishlistItem = {
      id: generateId('wish'),
      name: parsed.title || 'Rencana Belanja',
      targetPrice: parsed.amount,
      priority: parsed.wishlistPriority || 'medium',
      categoryId: catRes.categoryId,
      walletId: chosenWalletId,
      status: 'planned',
      note: parsed.note || `Dari ${sourceLabel}`,
      createdAt: entryIso,
    };

    return {
      ok: true,
      shouldSync: true,
      message: `Rencana "${newItem.name}" (${formatIDR(newItem.targetPrice)}) masuk ke Wishlist.`,
      nextState: {
        ...state,
        categories: catRes.categories,
        wishlist: [newItem, ...(state.wishlist || [])],
      },
    };
  }

  // 6. Tagihan & Gaji Rutin
  if (parsed.kind === 'recurring') {
    const recType: 'expense' | 'income' =
      parsed.recurringType || (parsed.type === 'income' ? 'income' : 'expense');
    const wRes = resolveOrCreateWallet(
      state.wallets,
      options.overrideWalletId || parsed.matchedWalletId,
      parsed.suggestedWallet,
      walletNote
    );
    const catRes = resolveOrCreateCategory(
      state.categories,
      recType,
      parsed.matchedCategoryId,
      parsed.suggestedCategory
    );
    const newRec: RecurringItem = {
      id: generateId('rec'),
      title: parsed.title || 'Jadwal Rutin',
      type: recType,
      amount: parsed.amount,
      categoryId: catRes.categoryId,
      walletId: wRes.walletId,
      frequency: parsed.frequency || 'monthly',
      dueDay: Math.min(28, Math.max(1, parsed.dueDay || entryDate.getDate())),
      lastLoggedPeriod: '',
      note: parsed.note || `Dari ${sourceLabel}`,
    };

    return {
      ok: true,
      shouldSync: true,
      message: `Jadwal rutin "${newRec.title}" (${formatIDR(newRec.amount)}) ditambahkan.`,
      nextState: {
        ...state,
        wallets: wRes.wallets,
        categories: catRes.categories,
        recurring: [...state.recurring, newRec],
      },
    };
  }

  // 7. Batas Pengeluaran / Budget
  if (parsed.kind === 'budget') {
    const catRes = resolveOrCreateCategory(
      state.categories,
      'expense',
      parsed.matchedCategoryId,
      parsed.suggestedCategory
    );
    const catObj = catRes.categories.find((c) => c.id === catRes.categoryId);
    const exists = state.budgets.find((b) => b.categoryId === catRes.categoryId);
    const nextBudgets: BudgetItem[] = exists
      ? state.budgets.map((b) =>
          b.categoryId === catRes.categoryId ? { ...b, limitAmount: parsed.amount } : b
        )
      : [
          ...state.budgets,
          { id: generateId('b'), categoryId: catRes.categoryId, limitAmount: parsed.amount },
        ];

    return {
      ok: true,
      shouldSync: true,
      message: `Batas ${catObj?.name || parsed.title} diatur ke ${formatIDR(parsed.amount)}/bulan.`,
      nextState: {
        ...state,
        categories: catRes.categories,
        budgets: nextBudgets,
      },
    };
  }

  // 8. Transaksi Biasa (Pengeluaran / Pemasukan / Pindah Saldo)
  const txId = generateId('tx');

  if (parsed.type === 'transfer') {
    const fromRes = resolveOrCreateWallet(
      state.wallets,
      options.overrideWalletId || parsed.matchedWalletId,
      parsed.suggestedWallet,
      walletNote
    );
    let nextWallets = fromRes.wallets;
    const sourceWalletId = fromRes.walletId;

    const toExplicit = options.overrideToWalletId || parsed.toWalletId;
    let destWalletId = '';
    if (toExplicit) {
      const exists = nextWallets.find((w) => w.id === toExplicit);
      if (exists) destWalletId = exists.id;
    }
    if (!destWalletId && parsed.suggestedToWallet) {
      const byName = nextWallets.find(
        (w) => w.name.trim().toLowerCase() === parsed.suggestedToWallet!.name.trim().toLowerCase()
      );
      if (byName) {
        destWalletId = byName.id;
      } else {
        const created: Wallet = {
          id: generateId('w'),
          name: parsed.suggestedToWallet.name,
          type: parsed.suggestedToWallet.type,
          initialBalance: 0,
          excludeFromSpendable: false,
          color: parsed.suggestedToWallet.color,
          note: walletNote,
        };
        nextWallets = [...nextWallets, created];
        destWalletId = created.id;
      }
    }
    if (!destWalletId) {
      destWalletId = nextWallets.find((w) => w.id !== sourceWalletId)?.id || '';
    }
    if (!sourceWalletId || !destWalletId || sourceWalletId === destWalletId) {
      return {
        ok: false,
        nextState: state,
        message: 'Pilih dua dompet yang berbeda untuk pindah saldo.',
        shouldSync: false,
      };
    }

    const fromName = nextWallets.find((w) => w.id === sourceWalletId)?.name || 'Asal';
    const toName = nextWallets.find((w) => w.id === destWalletId)?.name || 'Tujuan';

    const newTx: Transaction = {
      id: txId,
      type: 'transfer',
      amount: parsed.amount,
      title: parsed.title || `Pindah Saldo ${fromName} → ${toName}`,
      paymentMethod: `${fromName} → ${toName}`,
      categoryId: 'transfer',
      walletId: sourceWalletId,
      toWalletId: destWalletId,
      date: toISODate(entryDate),
      time: toHHMM(entryDate),
      note: parsed.note || (sourceLabel !== 'Catat Cepat' ? `Dari ${sourceLabel}` : ''),
      syncStatus: 'pending',
      updatedAt: entryIso,
    };

    return {
      ok: true,
      shouldSync: true,
      message: `${newTx.title} (${formatIDR(parsed.amount)}) dicatat.`,
      nextState: {
        ...state,
        wallets: nextWallets,
        transactions: [newTx, ...state.transactions],
        syncQueue: [
          {
            id: generateId('sq'),
            action: 'upsert_transaction' as const,
            entityId: txId,
            label: `Pindah Saldo: ${fromName} → ${toName} (${formatIDR(parsed.amount)})`,
            createdAt: entryIso,
          },
          ...state.syncQueue,
        ],
      },
    };
  }

  const wRes = resolveOrCreateWallet(
    state.wallets,
    options.overrideWalletId || parsed.matchedWalletId,
    parsed.suggestedWallet,
    walletNote
  );
  const catRes = resolveOrCreateCategory(
    state.categories,
    parsed.type === 'income' ? 'income' : 'expense',
    parsed.matchedCategoryId,
    parsed.suggestedCategory
  );

  const newTx: Transaction = {
    id: txId,
    type: parsed.type,
    amount: parsed.amount,
    title: parsed.title,
    paymentMethod: parsed.paymentMethod || undefined,
    categoryId: catRes.categoryId,
    walletId: wRes.walletId,
    date: toISODate(entryDate),
    time: toHHMM(entryDate),
    note: parsed.note || (sourceLabel !== 'Catat Cepat' ? `Dari ${sourceLabel}` : ''),
    syncStatus: 'pending',
    updatedAt: entryIso,
  };

  return {
    ok: true,
    shouldSync: true,
    message: `${parsed.title} (${formatIDR(parsed.amount)}) dicatat.`,
    nextState: {
      ...state,
      wallets: wRes.wallets,
      categories: catRes.categories,
      transactions: [newTx, ...state.transactions],
      syncQueue: [
        {
          id: generateId('sq'),
          action: 'upsert_transaction' as const,
          entityId: txId,
          label: `${parsed.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}: ${parsed.title} (${formatIDR(parsed.amount)})`,
          createdAt: entryIso,
        },
        ...state.syncQueue,
      ],
    },
  };
}
