/*
 * sticky-notes - Sticky Notes & Project Tasks for DeepSeek Harness
 * Copyright (C) 2026 Saiful Pantho
 * SPDX-License-Identifier: GPL-2.0-only
 *
 * This program is free software; you can redistribute it and/or modify it under the
 * terms of the GNU General Public License, version 2. See the LICENSE file.
 */
window.__ModuleLoader__.load({
  id: 'sticky-notes',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    let Primitives = null;
    try {
      Primitives = require('@deepseek-ai/dsh-client-ui-primitives');
    } catch {
      Primitives = null;
    }

    const TAB_ID = 'sticky-notes';
    const TAB_KIND = 'sticky-notes';
    const STORAGE_KEY = 'sticky-notes.v1';
    const MIGRATION_FLAG_KEY = 'sticky-notes.migrated.v1';
    const UI_PREF_KEY = 'sticky-notes.ui.v3';
    const DEFAULT_MAX_NOTES = 200;
    const DEFAULT_WALL_WIDTH_PX = 360;
    const DEFAULT_SECONDARY_SHORTCUT = 'Alt+Shift+N';
    const FENCE = '\u0060\u0060\u0060';

    /* ------------------------------------------------------------------ *
     * Localization (EN + ZH with full-width punctuation & {param} support)
     * ------------------------------------------------------------------ */

    const EN_TEXT = {
      button: 'Notes',
      buttonTitle: 'Sticky notes & tasks (Ctrl+Shift+N / \u2318Shift+N / {shortcut})',
      wallTitle: 'Sticky notes',
      guideDescription: 'Capture Markdown notes & project tasks backed by your Master CSV.',
      close: 'Close',
      noteKind: 'Note',
      taskKind: 'Task',
      placeholderNote: 'Write a Markdown note\u2026',
      placeholderTask: 'Write a project task\u2026',
      projectPlaceholder: 'Project (optional)',
      dueDateLabel: 'Date',
      clearDate: 'Clear date',
      overdueTag: 'Overdue',
      todayTag: 'Today',
      add: 'Add',
      hint: 'Ctrl+Enter to add \u2022 Ctrl+Shift+N or {shortcut} to focus',
      all: 'All',
      criticalChip: 'Critical',
      ungrouped: 'Ungrouped',
      empty: 'No notes or tasks yet. Type above to capture your first item.',
      noMatch: 'No items match this filter.',
      edit: 'Edit',
      save: 'Save',
      cancel: 'Cancel',
      remove: 'Delete',
      star: 'Star / pin',
      unstar: 'Unstar',
      promoteToTask: 'To Task',
      convertToNote: 'To Note',
      count: 'items',
      persistFailed: 'Host storage unavailable; using browser memory fallback.',
      capNotice: 'Limit reached ({max} items). Adding another removes the oldest non-critical item.',
      undoDelete: 'Item deleted.',
      undoCapped: 'Oldest non-critical item removed (limit reached).',
      undo: 'Undo',
      dismiss: 'Dismiss',
      emptyEditError: 'Text cannot be empty.',
      importance: 'Importance',
      colorLabel: 'Paper color',
      color_auto: 'Auto (tier)',
      color_yellow: 'Canary Yellow',
      color_pink: 'Soft Coral',
      color_amber: 'Warm Peach',
      color_blue: 'Pale Sky',
      color_lavender: 'Soft Lavender',
      imp_critical: 'Critical',
      imp_high: 'High',
      imp_normal: 'Normal',
      imp_low: 'Low',
      imp_subtle: 'Subtle',
      criticalSectionTitle: 'Pinned Critical ({count})',
      criticalEmpty: 'No critical items across any project.',
      criticalOnlyInProject: 'All items in this project are pinned in Critical above.',
      openMasterCsv: 'Open CSV',
      openMasterCsvTitle: 'Open Master CSV ({path})',
      openedMasterCsvToast: 'Opened Master CSV in default app.',
      openMasterCsvFailedToast: 'Could not launch locally \u2014 downloaded Master CSV instead.',
      exportCsv: 'CSV',
      exportAll: 'Export All',
      exportTasksOnly: 'Export Tasks Only',
      exportNotesOnly: 'Export Notes Only',
      exportCsvTitle: 'Export project CSV (UTF-8)',
      openDrawer: 'Drawer',
      openDrawerTitle: 'Open focused project drawer',
      backToWall: 'Back',
      searchPlaceholder: 'Search notes & tasks\u2026',
      sortImportance: 'Critical & stars',
      sortDateAsc: 'Date (earliest first)',
      sortDateDesc: 'Date (latest first)',
      sortNewest: 'Newest created',
      sortUpdated: 'Recently updated',
      allMonths: 'All months',
      noDateOption: 'No date',
      monthFilterLabel: 'Filter by month',
      segAll: 'All',
      segTasks: 'Tasks',
      segNotes: 'Notes',
      completedSection: 'Completed ({count})',
      insertIntoChat: 'Insert',
      insertIntoChatTitle: 'Insert text into chat composer',
      workInChat: 'Work in Chat',
      workInChatTitle: 'Send task context to chat composer',
      insertedToast: 'Inserted into chat composer.',
      copiedToast: 'No active chat input found \u2014 copied to clipboard.',
      copyFailedToast: 'No active chat input found and the clipboard is unavailable \u2014 select the note text and copy it manually.',
      saveFromChatTitle: 'Save to Sticky Notes',
      saveAsNote: 'Save as Note',
      saveAsTask: 'Save as Task',
      extractChecklist: 'Extract {count} checklist tasks',
      savedNoteToast: 'Saved snippet as sticky note.',
      savedTaskToast: 'Saved snippet as project task.',
      extractedTasksToast: 'Extracted {count} tasks from checklist.',
      useWorkspace: 'Use: {name}',
      pendingDrafts: 'Pending AI drafts ({count})',
      draftAdd: 'AI proposes adding a {kind}',
      draftUpdate: 'AI proposes editing a {kind}',
      draftDelete: 'AI proposes deleting a {kind}',
      draftBefore: 'Before',
      draftAfter: 'Proposed',
      approve: 'Approve & Save',
      editDraft: 'Edit draft',
      reject: 'Reject',
      quickAddInProject: 'Add item to {project}',
      markComplete: 'Mark task complete',
      markIncomplete: 'Reopen task',
      settingsTitle: 'Settings',
      settingsSectionCapture: 'Capture & Defaults',
      settingsSectionSync: 'Master CSV & Cloud Sync',
      settingsSectionAi: 'AI & Safety',
      settingsSectionMaintenance: 'Maintenance',
      settingDefaultKind: 'Default new item',
      settingAutoWorkspace: 'Auto-fill project from active workspace',
      settingDefaultSort: 'Default sort order',
      settingCriticalVis: 'Critical section visibility',
      critVisAlways: 'Always show',
      critVisWhenPresent: 'Only when critical items exist',
      settingDensity: 'Card density',
      densityComfortable: 'Comfortable',
      densityCompact: 'Compact',
      settingPrimaryShortcut: 'Primary shortcut',
      settingSecondaryShortcut: 'Secondary shortcut',
      settingApply: 'Apply',
      settingCsvPath: 'Master CSV file',
      settingCsvPathHint: 'Change this path in DSH Plugin Settings to point to a cloud folder.',
      copyPath: 'Copy path',
      copiedPathToast: 'Master CSV path copied.',
      openFolder: 'Open folder',
      openedFolderToast: 'Opened folder on host.',
      syncNow: 'Sync now',
      syncedNowToast: 'Reloaded Master CSV from disk.',
      lastSynced: 'Last synced: {time}',
      backupsCount: '{count} rolling snapshots in .backups/',
      openBackups: 'Open backups',
      settingAiMode: 'AI approval mode',
      aiModeDrafts: 'Pending Drafts (panel review, no chat pop-up)',
      aiModeDirectAsk: 'Chat pop-up (ask before writing CSV)',
      settingBlockBgAi: 'Block background / subagent AI writes',
      clearCompleted: 'Clear completed tasks ({count})',
      confirmClearCompleted: 'Confirm clear ({count})',
      clearedCompletedToast: 'Cleared {count} completed tasks.',
      expandAll: 'Expand all',
      collapseAll: 'Collapse all',
      settingsSavedToast: 'Settings saved.',
      settingsSavedLocal: 'Host unreachable — settings saved locally for this browser only.',
      shortcutInvalid: 'Shortcut needs at least one modifier, e.g. Alt+Shift+N.',
    };

    const ZH_TEXT = {
      button: '便签',
      buttonTitle: '便签与任务（Ctrl+Shift+N / \u2318Shift+N / {shortcut}）',
      wallTitle: '便签与任务',
      guideDescription: '记录 Markdown 便签与项目任务，数据统一保存于主 CSV 文件。',
      close: '关闭',
      noteKind: '便签',
      taskKind: '任务',
      placeholderNote: '输入 Markdown 便签内容……',
      placeholderTask: '输入项目待办任务……',
      projectPlaceholder: '项目名称（可选）',
      dueDateLabel: '日期',
      clearDate: '清除日期',
      overdueTag: '已逾期',
      todayTag: '今天',
      add: '添加',
      hint: 'Ctrl+Enter 添加 • Ctrl+Shift+N 或 {shortcut} 聚焦输入',
      all: '全部',
      criticalChip: '紧急置顶',
      ungrouped: '未分组',
      empty: '暂无便签或任务，直接在上方输入即可创建。',
      noMatch: '没有符合当前筛选条件的内容。',
      edit: '编辑',
      save: '保存',
      cancel: '取消',
      remove: '删除',
      star: '标星置顶',
      unstar: '取消标星',
      promoteToTask: '转为任务',
      convertToNote: '转为便签',
      count: '项',
      persistFailed: '宿主存储不可用，已临时回退到浏览器本地存储。',
      capNotice: '已达数量上限（{max} 项），继续添加将移除最早的非紧急非标星条目。',
      undoDelete: '已删除该条目。',
      undoCapped: '已达上限，已移除最早的非紧急条目。',
      undo: '撤销',
      dismiss: '忽略',
      emptyEditError: '内容不能为空。',
      importance: '重要程度',
      colorLabel: '便签纸颜色',
      color_auto: '跟随级别',
      color_yellow: '金丝雀黄',
      color_pink: '珊瑚粉',
      color_amber: '暖杏桃',
      color_blue: '淡天蓝',
      color_lavender: '柔雾紫',
      imp_critical: '紧急',
      imp_high: '高',
      imp_normal: '普通',
      imp_low: '低',
      imp_subtle: '次要',
      criticalSectionTitle: '图钉置顶 · 紧急（{count}）',
      criticalEmpty: '各项目下暂无紧急条目。',
      criticalOnlyInProject: '该项目下的条目已全部置顶显示在上方“图钉置顶”中。',
      openMasterCsv: '打开 CSV',
      openMasterCsvTitle: '打开主 CSV 文件（{path}）',
      openedMasterCsvToast: '已在默认应用中打开主 CSV 文件。',
      openMasterCsvFailedToast: '无法在本地直接启动应用，已为您下载主 CSV 文件。',
      exportCsv: 'CSV',
      exportAll: '导出全部',
      exportTasksOnly: '仅导出任务',
      exportNotesOnly: '仅导出便签',
      exportCsvTitle: '导出项目 CSV（UTF-8）',
      openDrawer: '抽屉',
      openDrawerTitle: '打开项目专注抽屉',
      backToWall: '返回',
      searchPlaceholder: '搜索便签与任务……',
      sortImportance: '优先级与标星',
      sortDateAsc: '日期（从早到晚）',
      sortDateDesc: '日期（从晚到早）',
      sortNewest: '最新创建',
      sortUpdated: '最近更新',
      allMonths: '全部月份',
      noDateOption: '无日期',
      monthFilterLabel: '按月份筛选',
      segAll: '全部',
      segTasks: '任务',
      segNotes: '便签',
      completedSection: '已完成（{count}）',
      insertIntoChat: '插入',
      insertIntoChatTitle: '将内容插入对话输入框',
      workInChat: '发到对话处理',
      workInChatTitle: '将项目任务上下文填入对话输入框',
      insertedToast: '已插入到对话输入框。',
      copiedToast: '未检测到当前对话输入框，已复制到剪贴板。',
      copyFailedToast: '未检测到当前对话输入框，且剪贴板不可用 — 请手动选择便签内容复制。',
      saveFromChatTitle: '保存到便签',
      saveAsNote: '存为便签',
      saveAsTask: '存为任务',
      extractChecklist: '提取 {count} 条清单为任务',
      savedNoteToast: '已保存片段到便签。',
      savedTaskToast: '已保存片段为项目任务。',
      extractedTasksToast: '已从清单提取 {count} 条任务。',
      useWorkspace: '使用：{name}',
      pendingDrafts: '待审批 AI 草稿（{count}）',
      draftAdd: 'AI 提议新增{kind}',
      draftUpdate: 'AI 提议修改{kind}',
      draftDelete: 'AI 提议删除{kind}',
      draftBefore: '原内容',
      draftAfter: '提议内容',
      approve: '批准并保存',
      editDraft: '编辑草稿',
      reject: '拒绝',
      quickAddInProject: '在“{project}”中添加条目',
      markComplete: '标记任务完成',
      markIncomplete: '重新打开任务',
      settingsTitle: '设置',
      settingsSectionCapture: '录入与默认项',
      settingsSectionSync: '主 CSV 与云同步',
      settingsSectionAi: 'AI 与安全策略',
      settingsSectionMaintenance: '维护与清理',
      settingDefaultKind: '默认新建类型',
      settingAutoWorkspace: '自动填入当前工作区为项目',
      settingDefaultSort: '默认排序方式',
      settingCriticalVis: '紧急置顶区显示方式',
      critVisAlways: '始终显示',
      critVisWhenPresent: '仅在有紧急条目时显示',
      settingDensity: '卡片间距',
      densityComfortable: '舒适',
      densityCompact: '紧凑',
      settingPrimaryShortcut: '主快捷键',
      settingSecondaryShortcut: '备用快捷键',
      settingApply: '应用',
      settingCsvPath: '主 CSV 文件路径',
      settingCsvPathHint: '如需改到云盘同步目录，请在 DSH 插件设置中修改文件路径。',
      copyPath: '复制路径',
      copiedPathToast: '已复制主 CSV 路径。',
      openFolder: '打开目录',
      openedFolderToast: '已打开所在文件夹。',
      syncNow: '立即同步',
      syncedNowToast: '已从磁盘重新加载主 CSV。',
      lastSynced: '上次同步：{time}',
      backupsCount: '.backups/ 中共保存 {count} 份滚动备份',
      openBackups: '打开备份目录',
      settingAiMode: 'AI 修改审批方式',
      aiModeDrafts: '待审批草稿（在侧栏审核编辑，无对话弹窗）',
      aiModeDirectAsk: '对话弹窗（写入 CSV 前在对话中确认）',
      settingBlockBgAi: '拦截后台/子代理 AI 修改便签',
      clearCompleted: '清理已完成任务（{count}）',
      confirmClearCompleted: '确认清理（{count}）',
      clearedCompletedToast: '已清理 {count} 条已完成任务（可撤销）。',
      expandAll: '全部展开',
      collapseAll: '全部折叠',
      settingsSavedToast: '设置已保存。',
      settingsSavedLocal: '无法连接主机 — 设置仅保存在此浏览器本地。',
      shortcutInvalid: '快捷键至少需要一个修饰键，例如 Alt+Shift+N。',
    };

    function interpolate(str, params) {
      let out = String(str ?? '');
      if (params && typeof params === 'object') {
        out = out.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, k) =>
          params[k] !== undefined && params[k] !== null ? String(params[k]) : match,
        );
      }
      return out;
    }

    function createLocaleBridge() {
      let activeLocale = 'en';
      let boundT = null;
      const listeners = new Set();

      function notify() {
        for (const fn of Array.from(listeners)) {
          try {
            fn();
          } catch {
            /* ignore */
          }
        }
      }

      function detectActive(locSvc) {
        try {
          const snap = locSvc?.getSnapshot?.();
          if (snap?.active) return String(snap.active);
        } catch {
          /* ignore */
        }
        return 'en';
      }

      return {
        subscribe(fn) {
          listeners.add(fn);
          return () => listeners.delete(fn);
        },
        getActive() {
          return activeLocale;
        },
        attach(locCtx) {
          const loc = locCtx?.locale;
          if (!loc) return () => {};
          const disposers = [];
          if (typeof loc.register === 'function') {
            try {
              const res = loc.register('stickyNotes', { en: EN_TEXT, zh: ZH_TEXT });
              if (typeof res === 'function') disposers.push(res);
            } catch {
              /* ignore */
            }
          }
          if (typeof loc.bind === 'function') {
            try {
              boundT = loc.bind('stickyNotes');
            } catch {
              boundT = null;
            }
          }
          activeLocale = detectActive(loc);
          notify();

          if (typeof locCtx.on === 'function') {
            disposers.push(
              locCtx.on('locale/change', () => {
                activeLocale = detectActive(loc);
                if (typeof loc.bind === 'function') {
                  try {
                    boundT = loc.bind('stickyNotes');
                  } catch {
                    /* ignore */
                  }
                }
                notify();
              }),
            );
          }

          return () => {
            boundT = null;
            for (const d of disposers) {
              try {
                if (typeof d === 'function') d();
              } catch {
                /* ignore */
              }
            }
          };
        },
        t(key, params) {
          let template = '';
          if (typeof boundT === 'function') {
            try {
              const candidate = boundT(key, params);
              if (
                typeof candidate === 'string' &&
                candidate !== key &&
                candidate !== `stickyNotes.${key}`
              ) {
                template = candidate;
              }
            } catch {
              template = '';
            }
          }
          if (!template) {
            const isZh = activeLocale.toLowerCase().startsWith('zh');
            template = (isZh ? ZH_TEXT[key] : EN_TEXT[key]) ?? EN_TEXT[key] ?? key;
          }
          return interpolate(template, params);
        },
      };
    }

    /* ------------------------------------------------------------------ *
     * Date & Sort Helpers
     * ------------------------------------------------------------------ */

    function getLocalTodayIso() {
      const now = new Date();
      const y = String(now.getFullYear());
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const d = String(now.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    function collectAvailableMonths(items) {
      const counts = new Map();
      for (const item of items) {
        if (item.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate)) {
          const ym = item.dueDate.slice(0, 7);
          counts.set(ym, (counts.get(ym) || 0) + 1);
        }
      }
      return Array.from(counts.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([ym, count]) => ({ ym, count }));
    }

    function formatMonthOption(ym, count, isZh) {
      const parts = ym.split('-');
      const y = Number(parts[0]);
      const m = Number(parts[1]);
      let label = ym;
      try {
        const dt = new Date(y, m - 1, 1);
        label = new Intl.DateTimeFormat(isZh ? 'zh-CN' : 'en-US', {
          year: 'numeric',
          month: 'short',
        }).format(dt);
      } catch {
        label = ym;
      }
      return count > 0 ? `${label} (${count})` : label;
    }

    function matchesMonthFilter(item, monthFilter) {
      if (!monthFilter) return true;
      if (monthFilter === '__none__') return !item.dueDate;
      return Boolean(item.dueDate) && item.dueDate.slice(0, 7) === monthFilter;
    }

    /*
     * A month that no longer has any items (its last task was deleted or re-dated) must not
     * stay selected: the <select> rendered blank while still filtering, so the panel showed
     * "No items match this filter" while appearing to sit on "All months".
     */
    function useReconcileMonthFilter(monthFilter, setMonthFilter, availableMonths) {
      React.useEffect(() => {
        if (
          monthFilter &&
          monthFilter !== '__none__' &&
          !availableMonths.some((m) => m && m.ym === monthFilter)
        ) {
          setMonthFilter('');
        }
      }, [monthFilter, setMonthFilter, availableMonths]);
    }

    function sortItemsClient(items, sortBy) {
      const rank = { critical: 0, high: 1, normal: 2, low: 3, subtle: 4 };
      return items.slice().sort((a, b) => {
        if (sortBy === 'newest') return b.createdAt - a.createdAt;
        if (sortBy === 'updated') return b.updatedAt - a.updatedAt;
        if (Boolean(a.completed) !== Boolean(b.completed)) return a.completed ? 1 : -1;

        if (sortBy === 'date-asc' || sortBy === 'date-desc') {
          const aHas = Boolean(a.dueDate);
          const bHas = Boolean(b.dueDate);
          if (aHas !== bHas) return aHas ? -1 : 1;
          if (aHas && bHas && a.dueDate !== b.dueDate) {
            return sortBy === 'date-asc'
              ? a.dueDate.localeCompare(b.dueDate)
              : b.dueDate.localeCompare(a.dueDate);
          }
        }

        if (a.importance === 'critical' && b.importance !== 'critical') return -1;
        if (b.importance === 'critical' && a.importance !== 'critical') return 1;
        if (a.starred !== b.starred) return a.starred ? -1 : 1;
        const diff = (rank[a.importance] ?? 2) - (rank[b.importance] ?? 2);
        return diff !== 0 ? diff : b.updatedAt - a.updatedAt;
      });
    }

    /* ------------------------------------------------------------------ *
     * Theme & Matte Paper Sticky-Note Color Tokens (Option 1: Pastel Paper)
     * - Critical: Canary Yellow (with top-center pushpin + subtle tilt)
     * - High: Soft Coral
     * - Normal: Warm Peach
     * - Low: Pale Sky
     * - Subtle: Soft Lavender-Gray
     * ------------------------------------------------------------------ */

    const IMPORTANCE_ORDER = ['critical', 'high', 'normal', 'low', 'subtle'];
    const COLOR_ORDER = ['auto', 'yellow', 'pink', 'amber', 'blue', 'lavender'];

    /*
     * `detectDarkTheme` is a plain read, so a raw call left the cards on the old palette
     * until some unrelated re-render. This subscribes to the theme service when it exposes
     * one and otherwise watches the <html> attributes / system preference DSH uses.
     */
    function useIsDarkTheme(ctx) {
      const [isDark, setIsDark] = React.useState(() => detectDarkTheme(ctx));
      React.useEffect(() => {
        const update = () => setIsDark(detectDarkTheme(ctx));
        update();
        const cleanups = [];
        try {
          const themeSvc = ctx && typeof ctx.get === 'function' ? ctx.get('theme') : null;
          if (themeSvc && typeof themeSvc.subscribe === 'function') {
            const dispose = themeSvc.subscribe(update);
            if (typeof dispose === 'function') cleanups.push(dispose);
          }
        } catch {
          /* ignore */
        }
        if (typeof document !== 'undefined' && typeof MutationObserver === 'function') {
          const observer = new MutationObserver(update);
          observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: [
              'data-ds-dark-theme',
              'data-theme',
              'data-color-scheme',
              'class',
              'style',
            ],
          });
          cleanups.push(() => observer.disconnect());
        }
        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
          const mq = window.matchMedia('(prefers-color-scheme: dark)');
          if (mq && typeof mq.addEventListener === 'function') {
            mq.addEventListener('change', update);
            cleanups.push(() => mq.removeEventListener('change', update));
          }
        }
        return () => {
          for (const fn of cleanups) {
            try {
              fn();
            } catch {
              /* ignore */
            }
          }
        };
      }, [ctx]);
      return isDark;
    }

    function detectDarkTheme(ctx) {
      try {
        const themeSvc = ctx && typeof ctx.get === 'function' ? ctx.get('theme') : null;
        if (themeSvc && typeof themeSvc.getSnapshot === 'function') {
          const snap = themeSvc.getSnapshot();
          if (snap && (snap.resolved === 'dark' || snap.scheme === 'dark')) return true;
          if (snap && (snap.resolved === 'light' || snap.scheme === 'light')) return false;
        }
      } catch {
        /* ignore */
      }
      if (typeof document !== 'undefined') {
        const root = document.documentElement;
        if (root.hasAttribute('data-ds-dark-theme')) {
          const val = root.getAttribute('data-ds-dark-theme');
          if (val !== 'false' && val !== '0') return true;
        }
        const attr = root.getAttribute('data-theme') || root.getAttribute('data-color-scheme') || '';
        if (attr.toLowerCase().includes('dark')) return true;
        if (attr.toLowerCase().includes('light')) return false;
      }
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
      return false;
    }

    const PALETTES = {
      dark: {
        critical: {
          bg: '#dfd175',
          strip: '#d1c264',
          border: '#bfb054',
          ink: '#2b2410',
          muted: '#5c4e24',
          badgeBg: '#4b3d17',
          badgeInk: '#fefce8',
          fieldBg: 'rgba(255, 255, 255, 0.72)',
        },
        high: {
          bg: '#dfb2ac',
          strip: '#d2a29b',
          border: '#bf8f88',
          ink: '#361d1a',
          muted: '#6b3f39',
          badgeBg: '#5c2822',
          badgeInk: '#fff5f4',
          fieldBg: 'rgba(255, 255, 255, 0.72)',
        },
        normal: {
          bg: '#dfc39b',
          strip: '#d1b389',
          border: '#bd9f75',
          ink: '#382711',
          muted: '#6e4f28',
          badgeBg: '#593c18',
          badgeInk: '#fffaf0',
          fieldBg: 'rgba(255, 255, 255, 0.72)',
        },
        low: {
          bg: '#b6ccda',
          strip: '#a5bdcc',
          border: '#92abbb',
          ink: '#162936',
          muted: '#395568',
          badgeBg: '#234257',
          badgeInk: '#f0f9ff',
          fieldBg: 'rgba(255, 255, 255, 0.72)',
        },
        subtle: {
          bg: '#cbc8d6',
          strip: '#bcb8c9',
          border: '#a8a4b7',
          ink: '#242230',
          muted: '#524e66',
          badgeBg: '#3a364d',
          badgeInk: '#f5f4fa',
          fieldBg: 'rgba(255, 255, 255, 0.72)',
        },
      },
      light: {
        critical: {
          bg: '#fef08a',
          strip: '#f6e46e',
          border: '#e5d25c',
          ink: '#2b2410',
          muted: '#635322',
          badgeBg: '#4b3d17',
          badgeInk: '#fefce8',
          fieldBg: 'rgba(255, 255, 255, 0.78)',
        },
        high: {
          bg: '#ffd2cc',
          strip: '#f7c2bb',
          border: '#e6afa8',
          ink: '#361d1a',
          muted: '#72413a',
          badgeBg: '#5c2822',
          badgeInk: '#fff5f4',
          fieldBg: 'rgba(255, 255, 255, 0.78)',
        },
        normal: {
          bg: '#ffe2b8',
          strip: '#f7d4a3',
          border: '#e5c08d',
          ink: '#382711',
          muted: '#735124',
          badgeBg: '#593c18',
          badgeInk: '#fffaf0',
          fieldBg: 'rgba(255, 255, 255, 0.78)',
        },
        low: {
          bg: '#d6ecf8',
          strip: '#c4e1f2',
          border: '#b0cfe2',
          ink: '#162936',
          muted: '#345469',
          badgeBg: '#234257',
          badgeInk: '#f0f9ff',
          fieldBg: 'rgba(255, 255, 255, 0.78)',
        },
        subtle: {
          bg: '#ebe8f2',
          strip: '#dedae8',
          border: '#cbc6d8',
          ink: '#242230',
          muted: '#54506b',
          badgeBg: '#3a364d',
          badgeInk: '#f5f4fa',
          fieldBg: 'rgba(255, 255, 255, 0.78)',
        },
      },
    };

    const COLOR_ALIAS = {
      yellow: 'critical',
      pink: 'high',
      amber: 'normal',
      blue: 'low',
      lavender: 'subtle',
    };

    function getTierPalette(tierOrColor, isDark) {
      const mode = isDark ? PALETTES.dark : PALETTES.light;
      const mapped = COLOR_ALIAS[tierOrColor] || tierOrColor || 'normal';
      return mode[mapped] || mode.normal;
    }

    /* ------------------------------------------------------------------ *
     * Safe Built-in Markdown Fallback + DSH MarkdownText Bridge
     * ------------------------------------------------------------------ */

    function renderInlineMarkdown(line) {
      const parts = [];
      let rest = String(line || '');
      let idx = 0;
      const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((https?:\/\/[^)\s]+)\))/;
      while (rest.length > 0) {
        const m = tokenRe.exec(rest);
        if (!m) {
          parts.push(rest);
          break;
        }
        if (m.index > 0) parts.push(rest.slice(0, m.index));
        const tok = m[0];
        if (tok.startsWith('**')) {
          parts.push(h('strong', { key: 'b' + idx++ }, tok.slice(2, -2)));
        } else if (tok.startsWith('`')) {
          parts.push(
            h(
              'code',
              {
                key: 'c' + idx++,
                style: {
                  fontFamily: 'ui-monospace, monospace',
                  fontSize: '0.9em',
                  padding: '0 3px',
                  borderRadius: '3px',
                  background: 'rgba(0,0,0,0.08)',
                },
              },
              tok.slice(1, -1),
            ),
          );
        } else {
          const linkMatch = tok.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
          if (linkMatch) {
            parts.push(
              h(
                'a',
                {
                  key: 'a' + idx++,
                  href: linkMatch[2],
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  style: { textDecoration: 'underline', color: 'inherit' },
                },
                linkMatch[1],
              ),
            );
          } else {
            parts.push(tok);
          }
        }
        rest = rest.slice(m.index + tok.length);
      }
      return parts;
    }

    function FallbackMarkdown({ text, strikeThrough, compact }) {
      const lines = String(text || '').split('\n');
      const blocks = [];
      let inCode = false;
      let codeLines = [];
      const preStyle = {
        margin: '4px 0',
        padding: '6px 8px',
        borderRadius: '4px',
        background: 'rgba(0,0,0,0.08)',
        overflowX: 'auto',
        fontFamily: 'ui-monospace, monospace',
        fontSize: '11.5px',
      };
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        if (line.trim().startsWith(FENCE)) {
          if (inCode) {
            blocks.push(h('pre', { key: 'pre-' + i, style: preStyle }, codeLines.join('\n')));
            codeLines = [];
            inCode = false;
          } else {
            inCode = true;
          }
          continue;
        }
        if (inCode) {
          codeLines.push(line);
          continue;
        }
        if (/^#{1,3}\s+/.test(line)) {
          blocks.push(
            h(
              'div',
              { key: 'h-' + i, style: { fontWeight: 700, marginTop: '2px', marginBottom: '2px' } },
              renderInlineMarkdown(line.replace(/^#{1,3}\s+/, '')),
            ),
          );
        } else if (/^[-*]\s+\[( |x|X)\]\s+/.test(line)) {
          const checked = /^[-*]\s+\[(x|X)\]/.test(line);
          const content = line.replace(/^[-*]\s+\[( |x|X)\]\s+/, '');
          blocks.push(
            h(
              'div',
              { key: 'chk-' + i, style: { display: 'flex', gap: '6px', alignItems: 'baseline' } },
              h('span', { 'aria-hidden': true }, checked ? '\u2611' : '\u2610'),
              h(
                'span',
                { style: checked ? { textDecoration: 'line-through', opacity: 0.75 } : null },
                renderInlineMarkdown(content),
              ),
            ),
          );
        } else if (/^[-*]\s+/.test(line)) {
          blocks.push(
            h(
              'div',
              { key: 'li-' + i, style: { paddingLeft: '8px' } },
              '\u2022 ',
              renderInlineMarkdown(line.replace(/^[-*]\s+/, '')),
            ),
          );
        } else {
          blocks.push(
            h(
              'div',
              { key: 'p-' + i, style: { minHeight: line ? undefined : '5px' } },
              renderInlineMarkdown(line),
            ),
          );
        }
      }
      if (inCode && codeLines.length > 0) {
        blocks.push(h('pre', { key: 'pre-end', style: preStyle }, codeLines.join('\n')));
      }
      return h(
        'div',
        {
          style: {
            fontSize: compact ? '12px' : '12.5px',
            lineHeight: compact ? 1.36 : 1.44,
            wordBreak: 'break-word',
            textDecoration: strikeThrough ? 'line-through' : 'none',
            opacity: strikeThrough ? 0.78 : 1,
          },
        },
        blocks,
      );
    }

    function NoteMarkdown({ text, strikeThrough, compact }) {
      if (Primitives && typeof Primitives.MarkdownText === 'function' && !strikeThrough) {
        try {
          return h(Primitives.MarkdownText, { text: String(text || '') });
        } catch {
          return h(FallbackMarkdown, { text, strikeThrough, compact });
        }
      }
      return h(FallbackMarkdown, { text, strikeThrough, compact });
    }

    /* ------------------------------------------------------------------ *
     * API Client + Sync Store (useSyncExternalStore-compatible)
     * ------------------------------------------------------------------ */

    function apiUrl(subPath) {
      const clean = subPath.startsWith('/') ? subPath.slice(1) : subPath;
      const root = '/api/sticky-notes/' + clean;
      /*
       * The host registers an absolute `/api/sticky-notes` prefix. Resolving a relative path
       * against `document.baseURI` produced `<base>/api/...` whenever the GUI was served
       * under a sub-path, which 404'd every call and silently dropped into localStorage.
       * Build from the origin so the path is always absolute.
       */
      if (typeof window !== 'undefined' && window.location && window.location.origin) {
        return window.location.origin + root;
      }
      return root;
    }

    class HostUnavailableError extends Error {}

    async function fetchJson(subPath, options = {}) {
      let resp;
      try {
        resp = await fetch(apiUrl(subPath), {
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json', ...(options.headers || {}) },
          ...options,
        });
      } catch (err) {
        throw new HostUnavailableError(err?.message || 'Network unavailable');
      }
      const data = await resp.json().catch(() => null);
      if (resp.status === 404 && !data) {
        throw new HostUnavailableError('Host route unavailable');
      }
      if (!resp.ok || !data || data.ok === false) {
        throw new Error(data?.error || `HTTP ${resp.status}`);
      }
      return data;
    }

    function readLocalFallbackNotes() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed?.notes) ? parsed.notes : [];
      } catch {
        return [];
      }
    }

    function writeLocalFallbackNotes(notes) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, notes }));
        return true;
      } catch {
        return false;
      }
    }

    function readUiPrefs() {
      try {
        const raw = window.localStorage.getItem(UI_PREF_KEY);
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    }

    function writeUiPrefs(prefs) {
      try {
        window.localStorage.setItem(UI_PREF_KEY, JSON.stringify(prefs));
      } catch {
        /* ignore */
      }
    }

    function createStore() {
      const prefs = readUiPrefs();
      let snapshot = {
        overlayOpen: false,
        settingsOpen: false,
        focusTick: 0,
        prefillProject: null,
        drawerProject: null,
        filter: null,
        collapsedProjects:
          prefs.collapsedProjects && typeof prefs.collapsedProjects === 'object'
            ? prefs.collapsedProjects
            : {},
        collapsedCompleted:
          prefs.collapsedCompleted && typeof prefs.collapsedCompleted === 'object'
            ? prefs.collapsedCompleted
            : {},
        projectSegments:
          prefs.projectSegments && typeof prefs.projectSegments === 'object'
            ? prefs.projectSegments
            : {},
        notes: [],
        drafts: [],
        undo: null,
        persistError: false,
        hostMode: true,
        loaded: false,
        version: 0,
        backupCount: 0,
        lastSyncAt: 0,
        toast: null,
        config: {
          maxNotes: DEFAULT_MAX_NOTES,
          wallWidthPx: DEFAULT_WALL_WIDTH_PX,
          csvFilePath: '',
          secondaryShortcut:
            typeof prefs.secondaryShortcut === 'string' && prefs.secondaryShortcut.trim()
              ? prefs.secondaryShortcut.trim()
              : DEFAULT_SECONDARY_SHORTCUT,
          requireDraftApproval:
            typeof prefs.requireDraftApproval === 'boolean' ? prefs.requireDraftApproval : true,
          blockBackgroundAiWrites:
            typeof prefs.blockBackgroundAiWrites === 'boolean'
              ? prefs.blockBackgroundAiWrites
              : true,
          defaultKind: prefs.defaultKind || 'note',
          autoFillWorkspace: Boolean(prefs.autoFillWorkspace),
          defaultSort: prefs.defaultSort || 'importance',
          criticalVisibility: prefs.criticalVisibility || 'always',
          cardDensity: prefs.cardDensity || 'comfortable',
        },
      };

      const listeners = new Set();
      let eventSource = null;
      let toastTimer = null;

      function persistPrefs(nextSnap) {
        writeUiPrefs({
          collapsedProjects: nextSnap.collapsedProjects,
          collapsedCompleted: nextSnap.collapsedCompleted,
          projectSegments: nextSnap.projectSegments,
          defaultKind: nextSnap.config.defaultKind,
          autoFillWorkspace: nextSnap.config.autoFillWorkspace,
          defaultSort: nextSnap.config.defaultSort,
          criticalVisibility: nextSnap.config.criticalVisibility,
          cardDensity: nextSnap.config.cardDensity,
          /* These three were omitted, so in browser-fallback mode they never survived a reload
             even though the panel reported "Settings saved." */
          secondaryShortcut: nextSnap.config.secondaryShortcut,
          requireDraftApproval: nextSnap.config.requireDraftApproval,
          blockBackgroundAiWrites: nextSnap.config.blockBackgroundAiWrites,
        });
      }

      function publish(patch) {
        let next = Object.assign({}, snapshot, patch);
        if (next.filter !== null && next.filter !== '__critical__') {
          const exists =
            next.filter === '__ungrouped__'
              ? next.notes.some((n) => !n.project)
              : next.notes.some((n) => n.project === next.filter);
          if (!exists) {
            next = Object.assign({}, next, { filter: null });
          }
        }
        snapshot = next;
        for (const fn of Array.from(listeners)) {
          try {
            fn();
          } catch {
            /* isolate */
          }
        }
      }

      /*
       * Mirrors the host cap policy: keep critical items, then starred, then newest, and
       * never trim the ids the current operation just created. The fallback used to trim by
       * array position while telling the user an "oldest non-critical item" was removed.
       */
      function trimToCap(items, maxNotes, protectIds) {
        const parsedMax = Number(maxNotes);
        const max =
          Number.isFinite(parsedMax) && parsedMax > 0
            ? Math.floor(parsedMax)
            : DEFAULT_MAX_NOTES;
        const list = Array.isArray(items) ? items : [];
        if (list.length <= max) return { kept: list.slice(), dropped: [] };

        const protect = new Set((protectIds || []).filter(Boolean));
        const isCritical = (n) => Boolean(n && n.importance === 'critical');
        const isStarred = (n) => Boolean(n && n.starred);
        const updatedAt = (n) => (n && Number.isFinite(n.updatedAt) ? n.updatedAt : 0);

        const candidates = list
          .filter((n) => !protect.has(n.id))
          .slice()
          .sort((a, b) => {
            if (isCritical(a) !== isCritical(b)) return isCritical(a) ? -1 : 1;
            if (isStarred(a) !== isStarred(b)) return isStarred(a) ? -1 : 1;
            return updatedAt(b) - updatedAt(a);
          });

        const protectedItems = list.filter((n) => protect.has(n.id));
        const keepCount = Math.max(0, max - protectedItems.length);
        const keptCandidates = candidates.slice(0, keepCount);
        const dropped = candidates.slice(keepCount);

        const keepIds = new Set(
          protectedItems.concat(keptCandidates).map((n) => n && n.id).filter(Boolean),
        );
        return { kept: list.filter((n) => keepIds.has(n && n.id)), dropped };
      }

      function makeLocalEntry(input) {
        const now = Date.now();
        const source = input || {};
        return {
          id: 'n' + now.toString(36) + Math.random().toString(36).slice(2, 7),
          kind: source.kind === 'task' ? 'task' : 'note',
          text: source.text !== undefined ? source.text : '',
          dueDate: typeof source.dueDate === 'string' ? source.dueDate : '',
          project: source.project || '',
          importance: source.importance || 'normal',
          starred: Boolean(source.starred),
          color: source.color || '',
          completed: Boolean(source.completed),
          completedAt: source.completed ? now : 0,
          createdAt: now,
          updatedAt: now,
          revision: 1,
          sourceSessionId: source.sourceSessionId || '',
          workspace: source.workspace || '',
        };
      }

      function applyServerState(state) {
        if (!state) return;
        const mergedConfig = Object.assign({}, snapshot.config, state.config || {});
        publish({
          notes: Array.isArray(state.notes) ? state.notes : [],
          drafts: Array.isArray(state.drafts) ? state.drafts : [],
          undo: state.undo || null,
          config: mergedConfig,
          version: state.version || snapshot.version,
          backupCount:
            typeof state.backupCount === 'number' ? state.backupCount : snapshot.backupCount,
          lastSyncAt:
            typeof state.lastSyncAt === 'number' ? state.lastSyncAt : snapshot.lastSyncAt,
          hostMode: true,
          persistError: false,
          loaded: true,
        });
        persistPrefs(snapshot);
      }

      function showToast(message) {
        if (toastTimer) clearTimeout(toastTimer);
        publish({ toast: message });
        toastTimer = setTimeout(() => publish({ toast: null }), 3200);
      }

      async function migrateLegacyIfNeeded(state) {
        try {
          if (window.localStorage.getItem(MIGRATION_FLAG_KEY) === '1') return;
        } catch {
          return;
        }
        const legacy = readLocalFallbackNotes();
        if (legacy.length > 0 && !state.legacyImported) {
          try {
            const res = await fetchJson('import', {
              method: 'POST',
              body: JSON.stringify({ notes: legacy }),
            });
            if (res.state) applyServerState(res.state);
          } catch {
            return;
          }
        }
        try {
          window.localStorage.setItem(MIGRATION_FLAG_KEY, '1');
        } catch {
          /* ignore */
        }
      }

      let liveSyncActive = false;

      function attachEventSource() {
        if (!liveSyncActive || typeof EventSource === 'undefined' || eventSource) return;
        try {
          eventSource = new EventSource(apiUrl('events'));
          eventSource.addEventListener('update', (ev) => {
            try {
              const payload = JSON.parse(ev.data || '{}');
              if (typeof payload.version === 'number' && payload.version !== snapshot.version) {
                void syncNow();
              }
            } catch {
              void syncNow();
            }
          });
          eventSource.onerror = () => {
            if (eventSource) {
              try {
                eventSource.close();
              } catch {
                /* ignore */
              }
              eventSource = null;
            }
          };
        } catch {
          eventSource = null;
        }
      }

      async function syncNow() {
        try {
          const data = await fetchJson('state', { method: 'GET' });
          applyServerState(data);
          attachEventSource();
          await migrateLegacyIfNeeded(data);
        } catch (err) {
          if (err instanceof HostUnavailableError || !snapshot.loaded) {
            const fallback = readLocalFallbackNotes();
            publish({
              notes: snapshot.loaded ? snapshot.notes : fallback,
              hostMode: false,
              persistError: !writeLocalFallbackNotes(snapshot.loaded ? snapshot.notes : fallback),
              loaded: true,
            });
          }
        }
      }

      function startLiveSync() {
        liveSyncActive = true;
        void syncNow();
        attachEventSource();
        const pollId = setInterval(() => void syncNow(), 15000);
        return () => {
          liveSyncActive = false;
          clearInterval(pollId);
          if (eventSource) {
            try {
              eventSource.close();
            } catch {
              /* ignore */
            }
            eventSource = null;
          }
          if (toastTimer) clearTimeout(toastTimer);
        };
      }

      return {
        subscribe(fn) {
          listeners.add(fn);
          return () => listeners.delete(fn);
        },
        getSnapshot() {
          return snapshot;
        },
        startLiveSync,
        syncNow,
        showToast,
        requestFocusComposer(projectName) {
          publish({
            settingsOpen: false,
            focusTick: snapshot.focusTick + 1,
            prefillProject: projectName !== undefined ? projectName : snapshot.prefillProject,
          });
        },
        clearPrefillProject() {
          if (snapshot.prefillProject !== null) publish({ prefillProject: null });
        },
        setOverlayOpen(next) {
          const overlayOpen = Boolean(next);
          if (snapshot.overlayOpen !== overlayOpen) {
            publish({
              overlayOpen,
              focusTick: overlayOpen ? snapshot.focusTick + 1 : snapshot.focusTick,
              drawerProject: overlayOpen ? snapshot.drawerProject : null,
              settingsOpen: overlayOpen ? snapshot.settingsOpen : false,
            });
            if (overlayOpen) void syncNow();
          }
        },
        toggleOverlay() {
          const overlayOpen = !snapshot.overlayOpen;
          publish({
            overlayOpen,
            focusTick: overlayOpen ? snapshot.focusTick + 1 : snapshot.focusTick,
            drawerProject: overlayOpen ? snapshot.drawerProject : null,
            settingsOpen: overlayOpen ? snapshot.settingsOpen : false,
          });
          if (overlayOpen) void syncNow();
        },
        openSettings() {
          publish({ settingsOpen: true, drawerProject: null });
        },
        closeSettings() {
          publish({ settingsOpen: false });
        },
        setFilter(next) {
          publish({ filter: next || null });
        },
        openDrawer(projectKey) {
          publish({ drawerProject: projectKey, settingsOpen: false });
        },
        closeDrawer() {
          publish({ drawerProject: null });
        },
        toggleCollapsed(projectKey) {
          const nextCollapsed = Object.assign({}, snapshot.collapsedProjects, {
            [projectKey]: !snapshot.collapsedProjects[projectKey],
          });
          const nextSnap = Object.assign({}, snapshot, { collapsedProjects: nextCollapsed });
          persistPrefs(nextSnap);
          publish({ collapsedProjects: nextCollapsed });
        },
        setAllCollapsed(collapsedFlag, projectKeys) {
          const nextCollapsed = {};
          for (const key of projectKeys) nextCollapsed[key] = Boolean(collapsedFlag);
          const nextSnap = Object.assign({}, snapshot, { collapsedProjects: nextCollapsed });
          persistPrefs(nextSnap);
          publish({ collapsedProjects: nextCollapsed });
        },
        toggleCompletedCollapsed(projectKey) {
          const nextMap = Object.assign({}, snapshot.collapsedCompleted, {
            [projectKey]: snapshot.collapsedCompleted[projectKey] === false ? true : false,
          });
          const nextSnap = Object.assign({}, snapshot, { collapsedCompleted: nextMap });
          persistPrefs(nextSnap);
          publish({ collapsedCompleted: nextMap });
        },
        setProjectSegment(projectKey, seg) {
          const nextMap = Object.assign({}, snapshot.projectSegments, { [projectKey]: seg });
          const nextSnap = Object.assign({}, snapshot, { projectSegments: nextMap });
          persistPrefs(nextSnap);
          publish({ projectSegments: nextMap });
        },
        async updateSettings(patch, t) {
          const nextConfig = Object.assign({}, snapshot.config, patch);
          publish({ config: nextConfig });
          persistPrefs(snapshot);
          if (snapshot.hostMode) {
            try {
              const res = await fetchJson('settings', {
                method: 'POST',
                body: JSON.stringify(patch),
              });
              applyServerState(res.state);
            } catch (err) {
              if (!(err instanceof HostUnavailableError)) {
                showToast(err.message);
                return;
              }
              /* The host is unreachable, so the value lives in localStorage only: label it
                 honestly instead of reporting a save that will not survive a reload. */
              if (t) showToast(t('settingsSavedLocal'));
              return;
            }
          }
          if (t) showToast(t('settingsSavedToast'));
        },
        async forceSyncNow(t) {
          if (snapshot.hostMode) {
            try {
              const res = await fetchJson('sync', { method: 'POST', body: '{}' });
              applyServerState(res.state);
              if (t) showToast(t('syncedNowToast'));
              return;
            } catch (err) {
              if (!(err instanceof HostUnavailableError)) {
                showToast(err.message);
                return;
              }
            }
          }
          await syncNow();
        },
        async openFolder(t) {
          if (!snapshot.hostMode) return;
          try {
            await fetchJson('open-folder', { method: 'POST', body: '{}' });
            if (t) showToast(t('openedFolderToast'));
          } catch (err) {
            showToast(err?.message || 'Unable to open folder');
          }
        },
        async openBackups(t) {
          if (!snapshot.hostMode) return;
          try {
            await fetchJson('open-backups', { method: 'POST', body: '{}' });
            if (t) showToast(t('openedFolderToast'));
          } catch (err) {
            showToast(err?.message || 'Unable to open backups folder');
          }
        },
        async clearCompletedTasks(t) {
          if (snapshot.hostMode) {
            try {
              const res = await fetchJson('clear-completed', { method: 'POST', body: '{}' });
              applyServerState(res.state);
              if (t && res.clearedCount > 0) {
                showToast(t('clearedCompletedToast', { count: res.clearedCount }));
              }
              return;
            } catch (err) {
              if (!(err instanceof HostUnavailableError)) {
                showToast(err.message);
                return;
              }
            }
          }
          const cleared = snapshot.notes.filter((n) => n.kind === 'task' && n.completed);
          if (cleared.length === 0) return;
          const next = snapshot.notes.filter((n) => !(n.kind === 'task' && n.completed));
          const ok = writeLocalFallbackNotes(next);
          publish({ notes: next, undo: { kind: 'delete', notes: cleared }, persistError: !ok });
          if (t) showToast(t('clearedCompletedToast', { count: cleared.length }));
        },
        async add(input) {
          if (snapshot.hostMode) {
            try {
              const res = await fetchJson('notes', { method: 'POST', body: JSON.stringify(input) });
              applyServerState(res.state);
              return res.note;
            } catch (err) {
              if (!(err instanceof HostUnavailableError)) {
                showToast(err.message);
                throw err;
              }
            }
          }
          const entry = makeLocalEntry(input);
          const max = snapshot.config.maxNotes || DEFAULT_MAX_NOTES;
          const trimmed = trimToCap([entry].concat(snapshot.notes), max, [entry.id]);
          const ok = writeLocalFallbackNotes(trimmed.kept);
          publish({
            notes: trimmed.kept,
            undo: trimmed.dropped.length ? { kind: 'trim', notes: trimmed.dropped } : null,
            persistError: !ok,
          });
          return entry;
        },
        async addBatch(items) {
          if (!Array.isArray(items) || items.length === 0) return [];
          if (snapshot.hostMode) {
            try {
              const res = await fetchJson('notes/batch', {
                method: 'POST',
                body: JSON.stringify({ items }),
              });
              applyServerState(res.state);
              return res.created || [];
            } catch (err) {
              if (!(err instanceof HostUnavailableError)) {
                showToast(err.message);
                throw err;
              }
            }
          }
          /*
           * One trim for the whole batch, protecting every item just created. Looping
           * `this.add` trimmed per item and could discard rows from the same batch.
           */
          const entries = items.map((item) => makeLocalEntry(item));
          const max = snapshot.config.maxNotes || DEFAULT_MAX_NOTES;
          const trimmed = trimToCap(
            entries.concat(snapshot.notes),
            max,
            entries.map((entry) => entry.id),
          );
          const ok = writeLocalFallbackNotes(trimmed.kept);
          publish({
            notes: trimmed.kept,
            undo: trimmed.dropped.length ? { kind: 'trim', notes: trimmed.dropped } : null,
            persistError: !ok,
          });
          return entries;
        },
        async update(id, patch) {
          if (snapshot.hostMode) {
            try {
              const res = await fetchJson('notes/' + encodeURIComponent(id), {
                method: 'PATCH',
                body: JSON.stringify(patch),
              });
              applyServerState(res.state);
              return res.note;
            } catch (err) {
              if (!(err instanceof HostUnavailableError)) {
                showToast(err.message);
                return;
              }
            }
          }
          const next = snapshot.notes.map((n) =>
            n.id === id ? Object.assign({}, n, patch, { updatedAt: Date.now() }) : n,
          );
          const ok = writeLocalFallbackNotes(next);
          publish({ notes: next, undo: null, persistError: !ok });
        },
        async toggleCompleted(id) {
          if (snapshot.hostMode) {
            try {
              const res = await fetchJson('notes/' + encodeURIComponent(id) + '/toggle', {
                method: 'POST',
                body: '{}',
              });
              applyServerState(res.state);
              return res.note;
            } catch (err) {
              if (!(err instanceof HostUnavailableError)) {
                showToast(err.message);
                return;
              }
            }
          }
          const cur = snapshot.notes.find((n) => n.id === id);
          if (cur) await this.update(id, { kind: 'task', completed: !cur.completed });
        },
        async convertKind(id, targetKind) {
          if (snapshot.hostMode) {
            try {
              const res = await fetchJson('notes/' + encodeURIComponent(id) + '/convert', {
                method: 'POST',
                body: JSON.stringify({ kind: targetKind }),
              });
              applyServerState(res.state);
              return res.note;
            } catch (err) {
              if (!(err instanceof HostUnavailableError)) {
                showToast(err.message);
                return;
              }
            }
          }
          const cur = snapshot.notes.find((n) => n.id === id);
          if (cur) {
            const nextKind = targetKind || (cur.kind === 'task' ? 'note' : 'task');
            await this.update(id, {
              kind: nextKind,
              completed: nextKind === 'task' ? cur.completed : false,
            });
          }
        },
        async remove(id) {
          if (snapshot.hostMode) {
            try {
              const res = await fetchJson('notes/' + encodeURIComponent(id), { method: 'DELETE' });
              applyServerState(res.state);
              return;
            } catch (err) {
              if (!(err instanceof HostUnavailableError)) {
                showToast(err.message);
                return;
              }
            }
          }
          const target = snapshot.notes.find((n) => n.id === id);
          if (!target) return;
          const next = snapshot.notes.filter((n) => n.id !== id);
          const ok = writeLocalFallbackNotes(next);
          publish({ notes: next, undo: { kind: 'delete', notes: [target] }, persistError: !ok });
        },
        async restoreUndo() {
          if (snapshot.hostMode) {
            try {
              const res = await fetchJson('undo', { method: 'POST', body: '{}' });
              applyServerState(res.state);
              return;
            } catch (err) {
              if (!(err instanceof HostUnavailableError)) {
                showToast(err.message);
                return;
              }
            }
          }
          if (!snapshot.undo || !Array.isArray(snapshot.undo.notes)) return;
          const existingIds = new Set(snapshot.notes.map((n) => n.id));
          const merged = snapshot.notes.concat(
            snapshot.undo.notes.filter((n) => !existingIds.has(n.id)),
          );
          const ok = writeLocalFallbackNotes(merged);
          publish({ notes: merged, undo: null, persistError: !ok });
        },
        async dismissUndo() {
          if (snapshot.hostMode) {
            try {
              const res = await fetchJson('undo/dismiss', { method: 'POST', body: '{}' });
              applyServerState(res.state);
              return;
            } catch (err) {
              if (!(err instanceof HostUnavailableError)) {
                showToast(err.message);
                return;
              }
            }
          }
          publish({ undo: null });
        },
        async approveDraft(draftId, overrides = {}) {
          try {
            const res = await fetchJson('drafts/' + encodeURIComponent(draftId) + '/approve', {
              method: 'POST',
              body: JSON.stringify(overrides),
            });
            applyServerState(res.state);
          } catch (err) {
            showToast(err?.message || 'Failed to approve draft');
          }
        },
        async rejectDraft(draftId) {
          try {
            const res = await fetchJson('drafts/' + encodeURIComponent(draftId) + '/reject', {
              method: 'POST',
              body: '{}',
            });
            applyServerState(res.state);
          } catch (err) {
            showToast(err?.message || 'Failed to reject draft');
          }
        },
        async openMasterCsv(t) {
          if (snapshot.hostMode) {
            try {
              await fetchJson('open-csv', { method: 'POST', body: '{}' });
              showToast(t('openedMasterCsvToast'));
              return;
            } catch {
              /* fall through to download */
            }
          }
          this.downloadCsv('__all__', 'all');
          showToast(t('openMasterCsvFailedToast'));
        },
        downloadCsv(projectKey, kindFilter = 'all') {
          const url =
            apiUrl('export.csv?project=') +
            encodeURIComponent(projectKey || '__all__') +
            '&kind=' +
            encodeURIComponent(kindFilter || 'all');
          const a = document.createElement('a');
          a.href = url;
          a.download = '';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        },
      };
    }

    function useStoreSnapshot(store) {
      return React.useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
    }

    function useLocaleBridge(localeBridge) {
      const active = React.useSyncExternalStore(
        localeBridge.subscribe,
        localeBridge.getActive,
        localeBridge.getActive,
      );
      return { t: localeBridge.t, isZh: String(active || '').toLowerCase().startsWith('zh') };
    }

    /* ------------------------------------------------------------------ *
     * Live Composer Bridge + Active Session Context (DSH 0.2.2-rc.5)
     * ------------------------------------------------------------------ */

    function createComposerBridge() {
      const entries = new Map();
      return {
        register(token, sessionKey, actions) {
          if (!actions) return;
          entries.set(token, {
            sessionKey: sessionKey ? String(sessionKey) : '__default__',
            actions,
            updatedAt: Date.now(),
          });
        },
        unregister(token) {
          entries.delete(token);
        },
        /*
         * Exact match only, for callers that know which conversation they are acting on:
         * falling back to "newest bridge from any session" could inject text into a
         * different, hidden conversation while reporting success.
         */
        getActionsForSession(sessionKey) {
          if (!sessionKey) return null;
          const list = Array.from(entries.values())
            .filter((e) => e.sessionKey === String(sessionKey))
            .sort((a, b) => b.updatedAt - a.updatedAt);
          return list.length > 0 ? list[0].actions : null;
        },
        /*
         * A single mounted composer is unambiguous, so using it cannot target the wrong
         * conversation; when several are mounted, refuse to guess.
         */
        getActionsIfUnambiguous() {
          if (entries.size !== 1) return null;
          return Array.from(entries.values())[0].actions;
        },
      };
    }

    function ComposerBridgeComponent({ bridge, ownerProps }) {
      const actions = ownerProps && ownerProps.inputActions ? ownerProps.inputActions : null;
      const sessionKey =
        ownerProps?.sessionKey || ownerProps?.sessionId || ownerProps?.session?.id || '__default__';

      React.useEffect(() => {
        if (!actions) return undefined;
        const token = Symbol('composer-bridge');
        bridge.register(token, sessionKey, actions);
        return () => bridge.unregister(token);
      }, [bridge, sessionKey, actions]);

      return null;
    }

    function getActiveWorkspaceContext(ctx) {
      let sessionId = '';
      let workspaceName = '';
      try {
        const uiSession = ctx.get?.('uiSession');
        const curSnap =
          uiSession?.adapter?.current?.getSnapshot?.() || uiSession?.current?.getSnapshot?.();
        if (curSnap && typeof curSnap === 'object') {
          sessionId = String(curSnap.key || curSnap.id || '');
          const sessionObj = curSnap.session || curSnap.record || curSnap;
          workspaceName = sessionObj.workspaceName || sessionObj.projectName || '';
          if (!workspaceName && sessionObj.workingDirectory) {
            const parts = String(sessionObj.workingDirectory).split(/[\\/]/).filter(Boolean);
            workspaceName = parts[parts.length - 1] || '';
          }
        }
      } catch {
        /* ignore */
      }
      try {
        if (!sessionId || !workspaceName) {
          const sessions = ctx.get?.('sessions');
          const snap = sessions?.getSnapshot?.();
          const cur =
            sessions?.current ||
            snap?.current ||
            sessions?.getCurrent?.() ||
            (sessionId && typeof sessions?.get === 'function' ? sessions.get(sessionId) : null);
          if (cur && typeof cur === 'object') {
            if (!sessionId && cur.id) sessionId = String(cur.id);
            if (!workspaceName) {
              workspaceName = cur.workspaceName || cur.projectName || '';
              if (!workspaceName && cur.workingDirectory) {
                const parts = String(cur.workingDirectory).split(/[\\/]/).filter(Boolean);
                workspaceName = parts[parts.length - 1] || '';
              }
            }
          }
        }
      } catch {
        /* ignore */
      }
      try {
        if (!workspaceName) {
          const ws = ctx.get?.('workspaces');
          const curWs = ws?.current || ws?.getSnapshot?.()?.current;
          if (curWs && (curWs.name || curWs.path)) {
            workspaceName =
              curWs.name || String(curWs.path).split(/[\\/]/).filter(Boolean).pop() || '';
          }
        }
      } catch {
        /* ignore */
      }
      return { sessionId, workspaceName };
    }

    function hasActiveSessionForRightDock(ctx) {
      try {
        const sr = ctx.get?.('sidebarRight');
        if (!sr || typeof sr.openTab !== 'function') return false;
        if (sr.mounted && typeof sr.mounted.getSnapshot === 'function') {
          return Boolean(sr.mounted.getSnapshot());
        }
        return Boolean(getActiveWorkspaceContext(ctx).sessionId);
      } catch {
        return false;
      }
    }

    function isStickyTabActiveInRightDock(ctx) {
      try {
        const sr = ctx.get?.('sidebarRight');
        if (!sr) return null;
        const expanded = typeof sr.isExpanded === 'function' ? Boolean(sr.isExpanded()) : false;
        const active = typeof sr.active === 'function' ? sr.active() : null;
        if (expanded && active && (active.kind === TAB_KIND || active.id === TAB_ID)) {
          return active;
        }
      } catch {
        /* ignore */
      }
      return null;
    }

    function openOrFocusStickyNotes(ctx, store, { toggleIfActive = false } = {}) {
      const sr = ctx.get?.('sidebarRight');
      if (sr && hasActiveSessionForRightDock(ctx)) {
        const activeTab = isStickyTabActiveInRightDock(ctx);
        if (toggleIfActive && activeTab) {
          if (typeof sr.hide === 'function') sr.hide(activeTab.id);
          else if (typeof sr.close === 'function') sr.close(activeTab.id);
          else if (typeof sr.toggleExpanded === 'function') sr.toggleExpanded();
          return;
        }
        store.setOverlayOpen(false);
        store.requestFocusComposer();
        try {
          sr.openTab(TAB_KIND);
        } catch {
          /* ignore */
        }
        void store.syncNow();
        return;
      }

      if (toggleIfActive) {
        store.toggleOverlay();
      } else {
        store.setOverlayOpen(true);
        store.requestFocusComposer();
      }
    }

    const SHORTCUT_MODIFIERS = [
      'ctrl',
      'control',
      'cmd',
      'meta',
      'mod',
      'alt',
      'option',
      'shift',
    ];

    /*
     * A shortcut must name one non-modifier key plus AT LEAST ONE modifier. Without that
     * rule a stored value like "n" matched every plain "n" keystroke, and because the
     * handler runs in the capture phase it called preventDefault + stopPropagation, so the
     * letter stopped working everywhere in DSH. Invalid values now simply never match.
     */
    function parseShortcut(shortcutStr) {
      if (!shortcutStr) return null;
      const tokens = String(shortcutStr)
        .split('+')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (tokens.length < 2) return null;
      const keyToken = tokens[tokens.length - 1];
      if (!keyToken || SHORTCUT_MODIFIERS.includes(keyToken)) return null;
      const modifiers = tokens.slice(0, -1);
      if (!modifiers.every((m) => SHORTCUT_MODIFIERS.includes(m))) return null;
      return { keyToken, modifiers };
    }

    /*
     * Matching on `e.key` alone fails for shifted digits (Shift+1 reports "!") and for any
     * non-Latin layout. `e.code` is physical and layout independent, so prefer it and fall
     * back to `e.key`.
     */
    function eventKeyMatches(e, keyToken) {
      const code = typeof e.code === 'string' ? e.code : '';
      if (code && typeof keyToken === 'string') {
        if (/^Key[A-Z]$/.test(code) && /^[a-z]$/.test(keyToken)) {
          return code.slice(3).toLowerCase() === keyToken;
        }
        if (/^Digit[0-9]$/.test(code) && /^[0-9]$/.test(keyToken)) {
          return code.slice(5) === keyToken;
        }
      }
      return typeof e.key === 'string' && e.key.toLowerCase() === keyToken;
    }

    function isEditableTarget(target) {
      if (!target || typeof target !== 'object') return false;
      if (target.isContentEditable === true) return true;
      const tag = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    }

    /*
     * While a field is focused only Ctrl/Meta combinations may fire: those do not produce a
     * character, so they cannot eat typing. Plain Alt/Shift shortcuts would.
     */
    function shortcutAllowsTyping(e, typing) {
      return !typing || Boolean(e.ctrlKey || e.metaKey);
    }

    /* Primary shortcut: Ctrl/Cmd + Shift + N, and explicitly not Ctrl+Alt+Shift+N. */
    function isPrimaryShortcutEvent(e, typing) {
      if (!e || !shortcutAllowsTyping(e, typing)) return false;
      if (!e.shiftKey || e.altKey) return false;
      if (!e.ctrlKey && !e.metaKey) return false;
      return eventKeyMatches(e, 'n');
    }

    function matchesShortcut(e, shortcutStr) {
      if (!e) return false;
      const parsed = parseShortcut(shortcutStr);
      if (!parsed) return false;
      const { keyToken, modifiers } = parsed;

      const needCtrl = modifiers.includes('ctrl') || modifiers.includes('control');
      const needMeta = modifiers.includes('cmd') || modifiers.includes('meta');
      const needMod = modifiers.includes('mod');
      const needAlt = modifiers.includes('alt') || modifiers.includes('option');
      const needShift = modifiers.includes('shift');

      if (needMod) {
        if (!(e.ctrlKey || e.metaKey)) return false;
      } else {
        if (needCtrl !== e.ctrlKey) return false;
        if (needMeta !== e.metaKey) return false;
      }
      if (needAlt !== e.altKey) return false;
      if (needShift !== e.shiftKey) return false;

      return eventKeyMatches(e, keyToken);
    }

    function findVisibleComposerDom() {
      if (typeof document === 'undefined') return null;
      const selectors = [
        '[data-conversation-region="composer"] [contenteditable="true"]',
        '[data-composer-card] [contenteditable="true"]',
        '[data-lexical-editor="true"]',
        '[data-conversation-region="composer"] textarea',
      ];
      for (const sel of selectors) {
        const nodes = document.querySelectorAll(sel);
        for (const el of nodes) {
          if (el.getClientRects().length > 0) return el;
        }
      }
      return null;
    }

    function focusComposerElement(actions) {
      const doFocus = () => {
        try {
          if (actions && typeof actions.focus === 'function') {
            actions.focus();
            return;
          }
        } catch {
          /* ignore */
        }
        const el = findVisibleComposerDom();
        if (el && typeof el.focus === 'function') el.focus();
      };
      doFocus();
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(doFocus);
    }

    function insertViaLexicalDom(el, text) {
      if (!el) return false;
      try {
        el.focus();
        if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
          const prev = el.value || '';
          const next = prev ? prev + '\n' + text : text;
          const proto =
            el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
          const desc = Object.getOwnPropertyDescriptor(proto, 'value');
          if (desc && typeof desc.set === 'function') desc.set.call(el, next);
          else el.value = next;
          el.dispatchEvent(new Event('input', { bubbles: true }));
          return true;
        }

        const sel = window.getSelection ? window.getSelection() : null;
        if (sel && (!sel.rangeCount || !el.contains(sel.anchorNode))) {
          const range = document.createRange();
          range.selectNodeContents(el);
          range.collapse(false);
          sel.removeAllRanges();
          sel.addRange(range);
        }

        const beforeLen = (el.textContent || '').length;
        if (typeof DataTransfer !== 'undefined' && typeof ClipboardEvent !== 'undefined') {
          const dt = new DataTransfer();
          dt.setData('text/plain', text);
          const pasteEv = new ClipboardEvent('paste', {
            bubbles: true,
            cancelable: true,
            clipboardData: dt,
          });
          el.dispatchEvent(pasteEv);
          if ((el.textContent || '').length > beforeLen) return true;
        }

        if (typeof document.execCommand === 'function') {
          const ok = document.execCommand('insertText', false, text);
          if (ok && (el.textContent || '').length > beforeLen) return true;
        }
      } catch {
        return false;
      }
      return false;
    }

    async function insertTextIntoChat(ctx, text, store, composerBridge, t) {
      let inserted = false;
      const { sessionId } = getActiveWorkspaceContext(ctx);
      const actions = composerBridge
        ? (sessionId && composerBridge.getActionsForSession(sessionId)) ||
          composerBridge.getActionsIfUnambiguous()
        : null;

      if (actions) {
        try {
          if (
            typeof actions.captureInsertion === 'function' &&
            typeof actions.insertText === 'function'
          ) {
            const span = actions.captureInsertion();
            if (span !== undefined && span !== null) {
              const res = actions.insertText(text, span);
              if (res !== false) inserted = true;
            }
          }
          if (!inserted && typeof actions.setDraft === 'function') {
            let prev = '';
            let known = false;
            if (typeof actions.getDraft === 'function') {
              prev = String(actions.getDraft() || '');
              known = true;
            } else {
              const domEl = findVisibleComposerDom();
              if (domEl) {
                prev = String(domEl.textContent || '').trim();
                known = true;
              }
            }
            /*
             * Without a readable previous draft, setting one would silently replace the
             * user's unsent text. Leave it to the DOM fallback, which appends.
             */
            if (known) {
              actions.setDraft(prev ? prev + '\n' + text : text);
              inserted = true;
            }
          }
        } catch {
          inserted = false;
        }
      }

      if (!inserted) {
        const domEl = findVisibleComposerDom();
        if (domEl) inserted = insertViaLexicalDom(domEl, text);
      }

      if (inserted) {
        focusComposerElement(actions);
        store.showToast(t('insertedToast'));
        return;
      }

      let copied = false;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(text);
          copied = true;
        }
      } catch {
        copied = false;
      }
      /* Only claim success when the write actually happened. */
      store.showToast(copied ? t('copiedToast') : t('copyFailedToast'));
    }

    function extractChecklistLines(text) {
      const lines = String(text || '').split(/\r?\n/);
      const tasks = [];
      for (const line of lines) {
        const m = line.match(/^\s*(?:[-*]|\d+\.)\s+\[( |x|X)\]\s+(.+)$/);
        if (m && m[2].trim()) {
          tasks.push({ text: m[2].trim(), completed: m[1].toLowerCase() === 'x' });
        }
      }
      return tasks;
    }

    /* ------------------------------------------------------------------ *
     * Icons & UI Components
     * ------------------------------------------------------------------ */

    const noteIcon = h(
      'svg',
      { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true, style: { display: 'block', flexShrink: 0 } },
      h('path', { d: 'M3 2h10v8l-3 3H3z', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinejoin: 'round' }),
      h('path', { d: 'M10 13v-3h3', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinejoin: 'round' }),
    );

    const pushpinSvg = h(
      'svg',
      {
        width: 19,
        height: 19,
        viewBox: '0 0 24 24',
        'aria-hidden': true,
        style: {
          position: 'absolute',
          top: '-9px',
          left: '50%',
          transform: 'translateX(-50%)',
          pointerEvents: 'none',
          filter: 'drop-shadow(0 2px 2px rgba(0, 0, 0, 0.28))',
        },
      },
      h('path', { d: 'M12 14v8', stroke: '#4b5563', strokeWidth: 1.8, strokeLinecap: 'round' }),
      h('ellipse', { cx: 12, cy: 12.5, rx: 6.5, ry: 2.6, fill: '#991b1b' }),
      h('path', { d: 'M8.5 5.5h7l-1 6.5h-5z', fill: '#dc2626' }),
      h('ellipse', { cx: 12, cy: 5.5, rx: 5, ry: 2.2, fill: '#ef4444' }),
      h('ellipse', { cx: 10.8, cy: 5, rx: 1.8, ry: 0.7, fill: '#fca5a5', opacity: 0.7 }),
    );

    const GuideIcon = () => noteIcon;

    function NotesButton({ ctx, store, wide, t }) {
      const snap = useStoreSnapshot(store);
      const pendingCount = snap.drafts.length;
      const criticalOpenCount = snap.notes.filter((n) => n.importance === 'critical' && !n.completed).length;
      const badgeCount = pendingCount > 0 ? pendingCount : criticalOpenCount;
      const shortcut = snap.config.secondaryShortcut || DEFAULT_SECONDARY_SHORTCUT;
      const isActive = Boolean(isStickyTabActiveInRightDock(ctx)) || snap.overlayOpen;

      return h(
        'button',
        {
          type: 'button',
          title: t('buttonTitle', { shortcut }),
          'aria-label': t('buttonTitle', { shortcut }),
          'aria-pressed': isActive ? 'true' : 'false',
          onClick: () => openOrFocusStickyNotes(ctx, store, { toggleIfActive: true }),
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            height: '28px',
            padding: '0 8px',
            border: '1px solid transparent',
            borderRadius: '6px',
            background: isActive ? 'var(--dsw-alias-bg-layer-2)' : 'transparent',
            color: isActive ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-secondary)',
            font: 'inherit',
            cursor: 'pointer',
            position: 'relative',
          },
        },
        noteIcon,
        wide ? h('span', { style: { fontSize: '13px' } }, t('button')) : null,
        badgeCount > 0
          ? h(
              'span',
              {
                style: {
                  fontSize: '10px',
                  fontWeight: 700,
                  lineHeight: 1,
                  padding: '2px 5px',
                  borderRadius: '999px',
                  background: pendingCount > 0 ? '#dc2626' : '#ca8a04',
                  color: '#ffffff',
                },
              },
              pendingCount > 0 ? `+${pendingCount}` : String(badgeCount),
            )
          : null,
      );
    }

    function ItemCard({ store, item, isDark, compact, onInsertChat, t }) {
      const [editing, setEditing] = React.useState(false);
      const [hovered, setHovered] = React.useState(false);
      const [editText, setEditText] = React.useState(item.text);
      const [editKind, setEditKind] = React.useState(item.kind || 'note');
      const [editDueDate, setEditDueDate] = React.useState(item.dueDate || '');
      const [editProject, setEditProject] = React.useState(item.project || '');
      const [editImportance, setEditImportance] = React.useState(item.importance || 'normal');
      const [editColor, setEditColor] = React.useState(item.color || 'auto');
      const [editStarred, setEditStarred] = React.useState(Boolean(item.starred));
      const [editError, setEditError] = React.useState('');

      const isTask = item.kind === 'task';
      const isCompleted = isTask && Boolean(item.completed);
      const palette = getTierPalette(item.color || item.importance, isDark);
      const isCritical = item.importance === 'critical';
      const showPin = isCritical && !editing && !isCompleted;
      const todayIso = getLocalTodayIso();
      const hasDate = Boolean(item.dueDate);
      const isOverdue = hasDate && !isCompleted && item.dueDate < todayIso;
      const isToday = hasDate && !isCompleted && item.dueDate === todayIso;

      function saveEdit() {
        const trimmed = editText.trim();
        if (!trimmed) {
          setEditError(t('emptyEditError'));
          return;
        }
        setEditError('');
        void store.update(item.id, {
          text: trimmed,
          kind: editKind,
          dueDate: editKind === 'task' ? editDueDate : '',
          project: editProject.trim(),
          importance: editImportance,
          color: editColor === 'auto' ? '' : editColor,
          starred: editStarred || editImportance === 'critical',
        });
        setEditing(false);
      }

      const paperBackground = editing
        ? palette.bg
        : `linear-gradient(to bottom, ${palette.strip} 0, ${palette.strip} 9px, ${palette.bg} 9px, ${palette.bg} 100%)`;

      const cardStyle = {
        position: 'relative',
        marginTop: showPin ? '7px' : undefined,
        background: paperBackground,
        color: palette.ink,
        border: `1px solid ${palette.border}`,
        borderRadius: '4px',
        padding: compact ? '12px 8px 6px' : '13px 10px 8px',
        opacity: isCompleted ? 0.80 : 1,
        boxShadow: '0 3px 6px rgba(0, 0, 0, 0.16), 0 1px 2px rgba(0, 0, 0, 0.10)',
        transform: showPin ? (hovered ? 'rotate(0deg)' : 'rotate(-0.7deg)') : undefined,
        transition: 'transform 0.18s ease, box-shadow 0.18s ease',
      };

      const actionBtnStyle = {
        border: '1px solid transparent',
        borderRadius: '4px',
        background: 'transparent',
        color: palette.muted,
        font: 'inherit',
        fontSize: compact ? '10.5px' : '11px',
        padding: compact ? '1px 4px' : '2px 5px',
        cursor: 'pointer',
      };

      const editFieldStyle = {
        border: '1px solid rgba(0, 0, 0, 0.22)',
        borderRadius: '4px',
        background: palette.fieldBg,
        color: palette.ink,
        font: 'inherit',
        fontSize: '11px',
        padding: '4px 5px',
      };

      if (editing) {
        return h(
          'div',
          { style: Object.assign({}, cardStyle, { padding: compact ? '8px' : '10px', marginTop: undefined, transform: undefined }) },
          h('textarea', {
            value: editText,
            rows: 3,
            autoFocus: true,
            'aria-label': t('placeholderNote'),
            onChange: (e) => {
              setEditText(e.target.value);
              if (editError) setEditError('');
            },
            onKeyDown: (e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                saveEdit();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setEditing(false);
                setEditError('');
              }
            },
            style: Object.assign({}, editFieldStyle, {
              width: '100%',
              boxSizing: 'border-box',
              fontSize: '12px',
              padding: '6px 8px',
              resize: 'vertical',
            }),
          }),
          editError
            ? h('div', { style: { fontSize: '11px', color: '#7f1d1d', marginTop: '4px', fontWeight: 700 } }, editError)
            : null,
          editKind === 'task'
            ? h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: '5px', marginTop: '6px' } },
                h('span', { style: { fontSize: '11px', color: palette.muted, fontWeight: 600 } }, t('dueDateLabel')),
                h('input', {
                  type: 'date',
                  value: editDueDate,
                  'aria-label': t('dueDateLabel'),
                  onChange: (e) => setEditDueDate(e.target.value),
                  style: Object.assign({}, editFieldStyle, { flex: '1 1 auto', minWidth: 0 }),
                }),
                editDueDate
                  ? h(
                      'button',
                      {
                        type: 'button',
                        title: t('clearDate'),
                        'aria-label': t('clearDate'),
                        onClick: () => setEditDueDate(''),
                        style: Object.assign({}, actionBtnStyle, { border: '1px solid rgba(0, 0, 0, 0.20)' }),
                      },
                      '\u00d7',
                    )
                  : null,
              )
            : null,
          h(
            'div',
            { style: { display: 'flex', gap: '5px', marginTop: '6px', flexWrap: 'wrap' } },
            h(
              'select',
              { value: editKind, onChange: (e) => setEditKind(e.target.value), style: editFieldStyle },
              h('option', { value: 'note' }, t('noteKind')),
              h('option', { value: 'task' }, t('taskKind')),
            ),
            h('input', {
              value: editProject,
              type: 'text',
              placeholder: t('projectPlaceholder'),
              'aria-label': t('projectPlaceholder'),
              onChange: (e) => setEditProject(e.target.value),
              style: Object.assign({}, editFieldStyle, { flex: '1 1 90px', minWidth: 0, padding: '4px 6px' }),
            }),
            h(
              'select',
              { value: editImportance, 'aria-label': t('importance'), onChange: (e) => setEditImportance(e.target.value), style: editFieldStyle },
              IMPORTANCE_ORDER.map((imp) => h('option', { key: imp, value: imp }, t('imp_' + imp))),
            ),
            h(
              'select',
              { value: editColor, 'aria-label': t('colorLabel'), onChange: (e) => setEditColor(e.target.value), style: editFieldStyle },
              COLOR_ORDER.map((c) => h('option', { key: c, value: c }, t('color_' + c))),
            ),
            h(
              'button',
              {
                type: 'button',
                onClick: () => setEditStarred(!editStarred),
                title: editStarred ? t('unstar') : t('star'),
                style: Object.assign({}, actionBtnStyle, { border: '1px solid rgba(0, 0, 0, 0.20)', fontWeight: 700, color: palette.ink }),
              },
              editStarred ? '\u2605' : '\u2606',
            ),
          ),
          h(
            'div',
            { style: { display: 'flex', gap: '6px', marginTop: '6px' } },
            h(
              'button',
              {
                type: 'button',
                onClick: saveEdit,
                style: {
                  border: 'none',
                  borderRadius: '4px',
                  background: palette.badgeBg,
                  color: palette.badgeInk,
                  font: 'inherit',
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '3px 9px',
                  cursor: 'pointer',
                },
              },
              t('save'),
            ),
            h(
              'button',
              {
                type: 'button',
                onClick: () => {
                  setEditing(false);
                  setEditError('');
                },
                style: actionBtnStyle,
              },
              t('cancel'),
            ),
          ),
        );
      }

      const workContextPrompt = [
        item.project ? `[${item.project}]` : '',
        'Task:',
        item.text,
        item.dueDate ? `(Due: ${item.dueDate})` : '',
      ]
        .filter(Boolean)
        .join(' ');

      const dateStatusLabel = isOverdue ? ` \u2022 ${t('overdueTag')}` : isToday ? ` \u2022 ${t('todayTag')}` : '';

      return h(
        'div',
        {
          style: cardStyle,
          onMouseEnter: showPin ? () => setHovered(true) : undefined,
          onMouseLeave: showPin ? () => setHovered(false) : undefined,
        },
        showPin
          ? h('div', {
              'aria-hidden': true,
              style: {
                position: 'absolute',
                top: '4px',
                left: '50%',
                width: '4px',
                height: '4px',
                borderRadius: '50%',
                background: 'rgba(0, 0, 0, 0.28)',
                transform: 'translateX(-50%)',
                pointerEvents: 'none',
              },
            })
          : null,
        showPin ? pushpinSvg : null,
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '5px', marginBottom: compact ? '3px' : '4px' } },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap', minWidth: 0 } },
            h(
              'span',
              {
                style: {
                  fontSize: '10px',
                  fontWeight: 700,
                  padding: '1px 6px',
                  borderRadius: '3px',
                  background: 'rgba(0, 0, 0, 0.08)',
                  color: palette.ink,
                  letterSpacing: '0.01em',
                },
              },
              t('imp_' + (item.importance || 'normal')),
            ),
            h(
              'span',
              {
                style: {
                  fontSize: '10px',
                  fontWeight: 600,
                  padding: '1px 5px',
                  borderRadius: '3px',
                  border: '1px solid rgba(0, 0, 0, 0.16)',
                  color: palette.muted,
                },
              },
              isTask ? t('taskKind') : t('noteKind'),
            ),
            hasDate
              ? h(
                  'span',
                  {
                    style: {
                      fontSize: '10px',
                      fontWeight: isOverdue || isToday ? 700 : 600,
                      padding: '1px 6px',
                      borderRadius: '3px',
                      background: isOverdue ? 'rgba(168, 32, 32, 0.15)' : 'transparent',
                      color: isOverdue ? '#7f1d1d' : isToday ? palette.ink : palette.muted,
                      border: '1px solid ' + (isOverdue ? 'rgba(168, 32, 32, 0.35)' : 'rgba(0, 0, 0, 0.16)'),
                      whiteSpace: 'nowrap',
                    },
                  },
                  item.dueDate + dateStatusLabel,
                )
              : null,
            item.project
              ? h(
                  'span',
                  {
                    style: {
                      fontSize: '10px',
                      color: palette.muted,
                      border: '1px solid rgba(0, 0, 0, 0.16)',
                      borderRadius: '3px',
                      padding: '1px 6px',
                      maxWidth: '130px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    },
                  },
                  item.project,
                )
              : null,
          ),
          h(
            'button',
            {
              type: 'button',
              title: item.starred ? t('unstar') : t('star'),
              'aria-label': item.starred ? t('unstar') : t('star'),
              onClick: () => store.update(item.id, { starred: !item.starred }),
              style: Object.assign({}, actionBtnStyle, {
                fontSize: '13px',
                padding: '0 3px',
                color: item.starred ? palette.ink : palette.muted,
              }),
            },
            item.starred ? '\u2605' : '\u2606',
          ),
        ),
        h(
          'div',
          { style: { display: 'flex', alignItems: 'flex-start', gap: '7px' } },
          isTask
            ? h('input', {
                type: 'checkbox',
                checked: isCompleted,
                'aria-label': isCompleted ? t('markIncomplete') : t('markComplete'),
                onChange: () => void store.toggleCompleted(item.id),
                style: { marginTop: '3px', width: '15px', height: '15px', accentColor: palette.badgeBg, cursor: 'pointer', flexShrink: 0 },
              })
            : null,
          h('div', { style: { flex: '1 1 0%', minWidth: 0 } }, h(NoteMarkdown, { text: item.text, strikeThrough: isCompleted, compact })),
        ),
        h(
          'div',
          { style: { display: 'flex', gap: '4px', marginTop: compact ? '4px' : '6px', flexWrap: 'wrap', alignItems: 'center' } },
          h(
            'button',
            {
              type: 'button',
              onClick: () => {
                setEditText(item.text);
                setEditKind(item.kind || 'note');
                setEditDueDate(item.dueDate || '');
                setEditProject(item.project || '');
                setEditImportance(item.importance || 'normal');
                setEditColor(item.color || 'auto');
                setEditStarred(Boolean(item.starred));
                setEditError('');
                setEditing(true);
              },
              style: actionBtnStyle,
            },
            t('edit'),
          ),
          h('button', { type: 'button', onClick: () => void store.convertKind(item.id), style: actionBtnStyle }, isTask ? t('convertToNote') : t('promoteToTask')),
          h(
            'button',
            {
              type: 'button',
              title: isTask && !isCompleted ? t('workInChatTitle') : t('insertIntoChatTitle'),
              onClick: () => onInsertChat(isTask && !isCompleted ? workContextPrompt : item.text),
              style: actionBtnStyle,
            },
            isTask && !isCompleted ? t('workInChat') : t('insertIntoChat'),
          ),
          h(
            'button',
            {
              type: 'button',
              'aria-label': t('remove'),
              onClick: () => void store.remove(item.id),
              style: Object.assign({}, actionBtnStyle, { marginLeft: 'auto', fontWeight: 600 }),
            },
            t('remove'),
          ),
        ),
      );
    }

    function DraftCard({ draft, store, isDark, t }) {
      const effectiveProposed = Object.assign({}, draft.previous || {}, draft.proposed || {});
      const [editing, setEditing] = React.useState(false);
      const [draftText, setDraftText] = React.useState(effectiveProposed.text || '');
      const [draftKind, setDraftKind] = React.useState(effectiveProposed.kind || 'note');
      const [draftDueDate, setDraftDueDate] = React.useState(effectiveProposed.dueDate || '');
      const [draftProject, setDraftProject] = React.useState(effectiveProposed.project || '');
      const [draftImportance, setDraftImportance] = React.useState(effectiveProposed.importance || 'normal');
      const [draftError, setDraftError] = React.useState('');
      const palette = getTierPalette(effectiveProposed.importance || 'normal', isDark);
      const kindLabel = (effectiveProposed.kind || draft.previous?.kind) === 'task' ? t('taskKind') : t('noteKind');
      const titleKey = draft.action === 'delete' ? 'draftDelete' : draft.action === 'update' ? 'draftUpdate' : 'draftAdd';
      const inputStyle = {
        border: '1px solid var(--dsw-alias-border-l2)',
        borderRadius: '6px',
        background: 'var(--dsw-alias-bg-base)',
        color: 'var(--dsw-alias-label-primary)',
        font: 'inherit',
        fontSize: '11px',
        padding: '4px 5px',
      };

      const prevDateTag = draft.previous?.dueDate ? ` \u2022 ${draft.previous.dueDate}` : '';
      const propDateTag = effectiveProposed.dueDate ? ` \u2022 ${effectiveProposed.dueDate}` : '';

      return h(
        'div',
        {
          style: {
            border: '1px dashed ' + palette.border,
            borderRadius: '6px',
            padding: '7px 9px',
            background: 'var(--dsw-alias-bg-layer-1)',
            color: 'var(--dsw-alias-label-primary)',
            fontSize: '11.5px',
          },
        },
        h('div', { style: { fontWeight: 700, marginBottom: '3px' } }, t(titleKey, { kind: kindLabel })),
        draft.reason ? h('div', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)', marginBottom: '5px' } }, draft.reason) : null,
        draft.previous
          ? h(
              'div',
              { style: { fontSize: '11px', padding: '4px 6px', borderRadius: '4px', background: 'var(--dsw-alias-bg-layer-2)', marginBottom: '4px', opacity: 0.85 } },
              h('strong', null, t('draftBefore') + ': '),
              `[${draft.previous.kind || 'note'}${draft.previous.completed ? ' \u2713' : ''}${prevDateTag}] ${draft.previous.text}`,
            )
          : null,
        draft.action !== 'delete' && !editing
          ? h(
              'div',
              { style: { fontSize: '11px', padding: '4px 6px', borderRadius: '4px', background: palette.bg, color: palette.ink, border: '1px solid ' + palette.border, marginBottom: '5px', whiteSpace: 'pre-wrap' } },
              h('strong', null, t('draftAfter') + ': '),
              `[${effectiveProposed.kind || 'note'}${effectiveProposed.completed ? ' \u2713' : ''}${propDateTag}${effectiveProposed.project ? ' \u2022 ' + effectiveProposed.project : ''}] ${effectiveProposed.text || ''}`,
            )
          : null,
        editing && draft.action !== 'delete'
          ? h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: '5px', marginBottom: '5px' } },
              h('textarea', {
                value: draftText,
                rows: 3,
                onChange: (e) => {
                  setDraftText(e.target.value);
                  if (draftError) setDraftError('');
                },
                style: Object.assign({}, inputStyle, { width: '100%', boxSizing: 'border-box', padding: '5px 7px' }),
              }),
              draftError
                ? h('div', { style: { fontSize: '11px', color: 'var(--dsw-alias-state-error-primary)', fontWeight: 700 } }, draftError)
                : null,
              draftKind === 'task'
                ? h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: '5px' } },
                    h('span', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } }, t('dueDateLabel')),
                    h('input', {
                      type: 'date',
                      value: draftDueDate,
                      onChange: (e) => setDraftDueDate(e.target.value),
                      style: Object.assign({}, inputStyle, { flex: '1 1 auto', minWidth: 0 }),
                    }),
                  )
                : null,
              h(
                'div',
                { style: { display: 'flex', gap: '5px', flexWrap: 'wrap' } },
                h(
                  'select',
                  { value: draftKind, onChange: (e) => setDraftKind(e.target.value), style: inputStyle },
                  h('option', { value: 'note' }, t('noteKind')),
                  h('option', { value: 'task' }, t('taskKind')),
                ),
                h('input', {
                  value: draftProject,
                  type: 'text',
                  placeholder: t('projectPlaceholder'),
                  onChange: (e) => setDraftProject(e.target.value),
                  style: Object.assign({}, inputStyle, { flex: '1 1 80px', minWidth: 0, padding: '4px 6px' }),
                }),
                h(
                  'select',
                  { value: draftImportance, onChange: (e) => setDraftImportance(e.target.value), style: inputStyle },
                  IMPORTANCE_ORDER.map((imp) => h('option', { key: imp, value: imp }, t('imp_' + imp))),
                ),
              ),
            )
          : null,
        h(
          'div',
          { style: { display: 'flex', gap: '5px', flexWrap: 'wrap' } },
          h(
            'button',
            {
              type: 'button',
              onClick: () => {
                if (editing && draft.action !== 'delete') {
                  const trimmed = draftText.trim();
                  if (!trimmed) {
                    setDraftError(t('emptyEditError'));
                    return;
                  }
                  setDraftError('');
                  void store.approveDraft(draft.draftId, {
                    kind: draftKind,
                    text: trimmed,
                    dueDate: draftKind === 'task' ? draftDueDate : '',
                    project: draftProject.trim(),
                    importance: draftImportance,
                  });
                } else {
                  void store.approveDraft(draft.draftId);
                }
              },
              style: {
                border: 'none',
                borderRadius: '6px',
                background: 'var(--dsw-alias-brand-primary)',
                color: 'var(--dsw-alias-bg-base)',
                font: 'inherit',
                fontSize: '11px',
                padding: '4px 8px',
                cursor: 'pointer',
              },
            },
            t('approve'),
          ),
          draft.action !== 'delete'
            ? h(
                'button',
                {
                  type: 'button',
                  onClick: () => setEditing(!editing),
                  style: {
                    border: '1px solid var(--dsw-alias-border-l2)',
                    borderRadius: '6px',
                    background: 'transparent',
                    color: 'var(--dsw-alias-label-primary)',
                    font: 'inherit',
                    fontSize: '11px',
                    padding: '4px 7px',
                    cursor: 'pointer',
                  },
                },
                t('editDraft'),
              )
            : null,
          h(
            'button',
            {
              type: 'button',
              onClick: () => void store.rejectDraft(draft.draftId),
              style: {
                border: 'none',
                borderRadius: '6px',
                background: 'transparent',
                color: 'var(--dsw-alias-state-error-primary)',
                font: 'inherit',
                fontSize: '11px',
                padding: '4px 7px',
                cursor: 'pointer',
              },
            },
            t('reject'),
          ),
        ),
      );
    }

    function ExportMenu({ projectKey, store, t, compact }) {
      const [open, setOpen] = React.useState(false);
      const wrapRef = React.useRef(null);

      React.useEffect(() => {
        if (!open) return;
        const onDocDown = (e) => {
          if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', onDocDown);
        return () => document.removeEventListener('mousedown', onDocDown);
      }, [open]);

      return h(
        'div',
        { ref: wrapRef, style: { position: 'relative', flexShrink: 0 } },
        h(
          'button',
          {
            type: 'button',
            title: t('exportCsvTitle'),
            onClick: () => setOpen(!open),
            style: {
              border: '1px solid var(--dsw-alias-border-l1)',
              borderRadius: '5px',
              background: 'transparent',
              color: 'var(--dsw-alias-label-secondary)',
              font: 'inherit',
              fontSize: compact ? '10px' : '11px',
              padding: compact ? '2px 5px' : '2px 7px',
              cursor: 'pointer',
            },
          },
          '\u2193 ' + t('exportCsv'),
        ),
        open
          ? h(
              'div',
              {
                style: {
                  position: 'absolute',
                  right: 0,
                  top: '100%',
                  marginTop: '4px',
                  minWidth: '145px',
                  background: 'var(--dsw-alias-bg-overlay)',
                  border: '1px solid var(--dsw-alias-border-l2)',
                  borderRadius: '8px',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.24)',
                  padding: '4px',
                  zIndex: 60,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                },
              },
              [
                ['all', 'exportAll'],
                ['tasks', 'exportTasksOnly'],
                ['notes', 'exportNotesOnly'],
              ].map(([kind, labelKey]) =>
                h(
                  'button',
                  {
                    key: kind,
                    type: 'button',
                    onClick: () => {
                      store.downloadCsv(projectKey, kind);
                      setOpen(false);
                    },
                    style: {
                      textAlign: 'left',
                      border: 'none',
                      borderRadius: '5px',
                      background: 'transparent',
                      color: 'var(--dsw-alias-label-primary)',
                      font: 'inherit',
                      fontSize: '11.5px',
                      padding: '5px 8px',
                      cursor: 'pointer',
                    },
                  },
                  t(labelKey),
                ),
              ),
            )
          : null,
      );
    }

    function ProjectItemsList({ items, projectKey, segment, onChangeSegment, store, snap, isDark, compact, onInsertChat, t, emptyMessage }) {
      const segFilter = segment || 'all';
      const filteredBySeg =
        segFilter === 'tasks'
          ? items.filter((n) => n.kind === 'task')
          : segFilter === 'notes'
            ? items.filter((n) => n.kind !== 'task')
            : items;

      const activeItems = filteredBySeg.filter((n) => !(n.kind === 'task' && n.completed));
      const completedTasks = filteredBySeg.filter((n) => n.kind === 'task' && n.completed);
      const completedCollapsed = snap.collapsedCompleted[projectKey] !== false;

      const segBtnStyle = (active) => ({
        border: '1px solid ' + (active ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l1)'),
        borderRadius: '6px',
        background: active ? 'var(--dsw-alias-bg-layer-2)' : 'transparent',
        color: active ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-secondary)',
        font: 'inherit',
        fontSize: '10.5px',
        fontWeight: active ? 600 : 400,
        padding: '2px 7px',
        cursor: 'pointer',
      });

      return h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: compact ? '7px' : '9px' } },
        h(
          'div',
          { style: { display: 'flex', gap: '4px', alignItems: 'center' } },
          ['all', 'tasks', 'notes'].map((seg) =>
            h(
              'button',
              { key: seg, type: 'button', onClick: () => onChangeSegment(seg), style: segBtnStyle(segFilter === seg) },
              t('seg' + seg.charAt(0).toUpperCase() + seg.slice(1)),
            ),
          ),
        ),
        activeItems.length === 0 && completedTasks.length === 0
          ? h('div', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)', padding: '3px 2px' } }, emptyMessage || t('noMatch'))
          : activeItems.map((item) => h(ItemCard, { key: item.id, store, item, isDark, compact, onInsertChat, t })),
        completedTasks.length > 0
          ? h(
              'div',
              {
                style: {
                  marginTop: '2px',
                  borderTop: '1px dashed var(--dsw-alias-border-l1)',
                  paddingTop: '5px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: compact ? '6px' : '8px',
                },
              },
              h(
                'button',
                {
                  type: 'button',
                  'aria-expanded': completedCollapsed ? 'false' : 'true',
                  onClick: () => store.toggleCompletedCollapsed(projectKey),
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--dsw-alias-label-secondary)',
                    font: 'inherit',
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '2px 0',
                    cursor: 'pointer',
                    textAlign: 'left',
                  },
                },
                h('span', { 'aria-hidden': true }, completedCollapsed ? '\u25b8' : '\u25be'),
                t('completedSection', { count: completedTasks.length }),
              ),
              completedCollapsed
                ? null
                : completedTasks.map((item) => h(ItemCard, { key: item.id, store, item, isDark, compact, onInsertChat, t })),
            )
          : null,
      );
    }

    function SettingsView({ store, snap, panelRef, t }) {
      const cfg = snap.config;
      const [shortcutDraft, setShortcutDraft] = React.useState(cfg.secondaryShortcut || DEFAULT_SECONDARY_SHORTCUT);
      const [confirmClear, setConfirmClear] = React.useState(false);

      React.useEffect(() => {
        setShortcutDraft(cfg.secondaryShortcut || DEFAULT_SECONDARY_SHORTCUT);
      }, [cfg.secondaryShortcut]);

      const completedCount = snap.notes.filter((n) => n.kind === 'task' && n.completed).length;
      const projectKeys = Array.from(new Set(snap.notes.map((n) => (n.project ? n.project : '__ungrouped__'))));
      const csvPathLabel = cfg.csvFilePath || '~/.dsh/sticky-notes/sticky-notes.csv';
      const lastSyncText = snap.lastSyncAt
        ? new Date(snap.lastSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : '\u2014';

      const sectionStyle = {
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '9px',
        background: 'var(--dsw-alias-bg-layer-1)',
        padding: '9px 10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      };
      const sectionTitleStyle = {
        fontSize: '11px',
        fontWeight: 700,
        color: 'var(--dsw-alias-label-secondary)',
        textTransform: 'uppercase',
        letterSpacing: '0.03em',
      };
      const rowStyle = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '12px' };
      const btnStyle = (active) => ({
        border: '1px solid ' + (active ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l1)'),
        borderRadius: '6px',
        background: active ? 'var(--dsw-alias-bg-layer-2)' : 'transparent',
        color: active ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-primary)',
        font: 'inherit',
        fontSize: '11px',
        fontWeight: active ? 600 : 400,
        padding: '3px 8px',
        cursor: 'pointer',
      });
      const selectStyle = {
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '6px',
        background: 'var(--dsw-alias-bg-layer-2)',
        color: 'var(--dsw-alias-label-primary)',
        font: 'inherit',
        fontSize: '11.5px',
        padding: '4px 6px',
        maxWidth: '175px',
      };

      return h(
        'div',
        {
          ref: panelRef,
          style: {
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            minHeight: 0,
            background: 'var(--dsw-alias-bg-base)',
            color: 'var(--dsw-alias-label-primary)',
            font: 'inherit',
          },
        },
        h(
          'div',
          {
            style: {
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 10px',
              borderBottom: '1px solid var(--dsw-alias-border-l1)',
              background: 'var(--dsw-alias-bg-layer-1)',
            },
          },
          h('button', { type: 'button', onClick: () => store.closeSettings(), style: btnStyle(false) }, '\u2190 ' + t('backToWall')),
          h('strong', { style: { fontSize: '12.5px' } }, t('settingsTitle')),
        ),
        h(
          'div',
          {
            style: {
              flex: '1 1 0%',
              minHeight: 0,
              overflowY: 'auto',
              overflowX: 'hidden',
              overscrollBehavior: 'contain',
              scrollbarWidth: 'thin',
              padding: '10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            },
          },
          h(
            'div',
            { style: sectionStyle },
            h('div', { style: sectionTitleStyle }, t('settingsSectionCapture')),
            h(
              'div',
              { style: rowStyle },
              h('span', null, t('settingDefaultKind')),
              h(
                'div',
                { style: { display: 'flex', gap: '4px' } },
                ['note', 'task'].map((k) =>
                  h(
                    'button',
                    {
                      key: k,
                      type: 'button',
                      onClick: () => void store.updateSettings({ defaultKind: k }, t),
                      style: btnStyle((cfg.defaultKind || 'note') === k),
                    },
                    k === 'task' ? t('taskKind') : t('noteKind'),
                  ),
                ),
              ),
            ),
            h(
              'label',
              { style: Object.assign({}, rowStyle, { cursor: 'pointer' }) },
              h('span', null, t('settingAutoWorkspace')),
              h('input', {
                type: 'checkbox',
                checked: Boolean(cfg.autoFillWorkspace),
                onChange: (e) => void store.updateSettings({ autoFillWorkspace: e.target.checked }, t),
              }),
            ),
            h(
              'div',
              { style: rowStyle },
              h('span', null, t('settingDefaultSort')),
              h(
                'select',
                { value: cfg.defaultSort || 'importance', onChange: (e) => void store.updateSettings({ defaultSort: e.target.value }, t), style: selectStyle },
                h('option', { value: 'importance' }, t('sortImportance')),
                h('option', { value: 'date-asc' }, t('sortDateAsc')),
                h('option', { value: 'date-desc' }, t('sortDateDesc')),
                h('option', { value: 'newest' }, t('sortNewest')),
                h('option', { value: 'updated' }, t('sortUpdated')),
              ),
            ),
            h(
              'div',
              { style: rowStyle },
              h('span', null, t('settingCriticalVis')),
              h(
                'select',
                { value: cfg.criticalVisibility || 'always', onChange: (e) => void store.updateSettings({ criticalVisibility: e.target.value }, t), style: selectStyle },
                h('option', { value: 'always' }, t('critVisAlways')),
                h('option', { value: 'when-present' }, t('critVisWhenPresent')),
              ),
            ),
            h(
              'div',
              { style: rowStyle },
              h('span', null, t('settingDensity')),
              h(
                'div',
                { style: { display: 'flex', gap: '4px' } },
                [
                  ['comfortable', 'densityComfortable'],
                  ['compact', 'densityCompact'],
                ].map(([val, key]) =>
                  h(
                    'button',
                    {
                      key: val,
                      type: 'button',
                      onClick: () => void store.updateSettings({ cardDensity: val }, t),
                      style: btnStyle((cfg.cardDensity || 'comfortable') === val),
                    },
                    t(key),
                  ),
                ),
              ),
            ),
            h(
              'div',
              { style: rowStyle },
              h('span', null, t('settingPrimaryShortcut')),
              h('code', { style: { fontFamily: 'ui-monospace, monospace', fontSize: '11px', padding: '2px 6px', borderRadius: '5px', background: 'var(--dsw-alias-bg-layer-2)' } }, 'Ctrl+Shift+N (\u2318Shift+N on macOS)'),
            ),
            h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px' } },
              h('span', null, t('settingSecondaryShortcut')),
              h(
                'div',
                { style: { display: 'flex', gap: '5px' } },
                h('input', {
                  type: 'text',
                  value: shortcutDraft,
                  onChange: (e) => setShortcutDraft(e.target.value),
                  style: {
                    flex: '1 1 0%',
                    minWidth: 0,
                    border: '1px solid var(--dsw-alias-border-l1)',
                    borderRadius: '6px',
                    background: 'var(--dsw-alias-bg-layer-2)',
                    color: 'var(--dsw-alias-label-primary)',
                    font: 'inherit',
                    fontSize: '11.5px',
                    padding: '4px 7px',
                  },
                }),
                h(
                  'button',
                  {
                    type: 'button',
                    onClick: () => {
                      const raw = shortcutDraft.trim();
                      if (raw && !parseShortcut(raw)) {
                        store.showToast(t('shortcutInvalid'));
                        return;
                      }
                      void store.updateSettings(
                        { secondaryShortcut: raw || DEFAULT_SECONDARY_SHORTCUT },
                        t,
                      );
                    },
                    style: btnStyle(false),
                  },
                  t('settingApply'),
                ),
              ),
            ),
          ),

          h(
            'div',
            { style: sectionStyle },
            h('div', { style: sectionTitleStyle }, t('settingsSectionSync')),
            h('div', { style: { fontSize: '11.5px', fontWeight: 600 } }, t('settingCsvPath')),
            h(
              'div',
              {
                style: {
                  fontFamily: 'ui-monospace, monospace',
                  fontSize: '10.5px',
                  padding: '5px 7px',
                  borderRadius: '6px',
                  background: 'var(--dsw-alias-bg-base)',
                  border: '1px solid var(--dsw-alias-border-l1)',
                  wordBreak: 'break-all',
                },
              },
              csvPathLabel,
            ),
            h('div', { style: { fontSize: '10.5px', color: 'var(--dsw-alias-label-secondary)' } }, t('settingCsvPathHint')),
            h(
              'div',
              { style: { display: 'flex', flexWrap: 'wrap', gap: '5px' } },
              h(
                'button',
                {
                  type: 'button',
                  onClick: async () => {
                    try {
                      await navigator.clipboard?.writeText(csvPathLabel);
                      store.showToast(t('copiedPathToast'));
                    } catch {
                      /* ignore */
                    }
                  },
                  style: btnStyle(false),
                },
                t('copyPath'),
              ),
              snap.hostMode ? h('button', { type: 'button', onClick: () => void store.openMasterCsv(t), style: btnStyle(false) }, t('openMasterCsv')) : null,
              snap.hostMode ? h('button', { type: 'button', onClick: () => void store.openFolder(t), style: btnStyle(false) }, t('openFolder')) : null,
              h('button', { type: 'button', onClick: () => void store.forceSyncNow(t), style: btnStyle(false) }, t('syncNow')),
            ),
            h('div', { style: { fontSize: '10.5px', color: 'var(--dsw-alias-label-secondary)' } }, t('lastSynced', { time: lastSyncText })),
            snap.hostMode
              ? h(
                  'div',
                  { style: rowStyle },
                  h('span', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } }, t('backupsCount', { count: snap.backupCount || 0 })),
                  h('button', { type: 'button', onClick: () => void store.openBackups(t), style: btnStyle(false) }, t('openBackups')),
                )
              : null,
          ),

          h(
            'div',
            { style: sectionStyle },
            h('div', { style: sectionTitleStyle }, t('settingsSectionAi')),
            h('div', { style: { fontSize: '12px', fontWeight: 600 } }, t('settingAiMode')),
            h(
              'label',
              { style: { display: 'flex', alignItems: 'flex-start', gap: '7px', fontSize: '11.5px', cursor: 'pointer' } },
              h('input', {
                type: 'radio',
                name: 'sticky-ai-mode',
                checked: Boolean(cfg.requireDraftApproval),
                onChange: () => void store.updateSettings({ requireDraftApproval: true }, t),
              }),
              h('span', null, t('aiModeDrafts')),
            ),
            h(
              'label',
              { style: { display: 'flex', alignItems: 'flex-start', gap: '7px', fontSize: '11.5px', cursor: 'pointer' } },
              h('input', {
                type: 'radio',
                name: 'sticky-ai-mode',
                checked: !cfg.requireDraftApproval,
                onChange: () => void store.updateSettings({ requireDraftApproval: false }, t),
              }),
              h('span', null, t('aiModeDirectAsk')),
            ),
            h(
              'label',
              { style: Object.assign({}, rowStyle, { cursor: 'pointer', paddingTop: '2px' }) },
              h('span', null, t('settingBlockBgAi')),
              h('input', {
                type: 'checkbox',
                checked: Boolean(cfg.blockBackgroundAiWrites),
                onChange: (e) => void store.updateSettings({ blockBackgroundAiWrites: e.target.checked }, t),
              }),
            ),
          ),

          h(
            'div',
            { style: sectionStyle },
            h('div', { style: sectionTitleStyle }, t('settingsSectionMaintenance')),
            h(
              'div',
              { style: { display: 'flex', flexWrap: 'wrap', gap: '6px' } },
              h('button', { type: 'button', onClick: () => store.setAllCollapsed(false, projectKeys), style: btnStyle(false) }, t('expandAll')),
              h('button', { type: 'button', onClick: () => store.setAllCollapsed(true, projectKeys), style: btnStyle(false) }, t('collapseAll')),
            ),
            completedCount > 0
              ? !confirmClear
                ? h(
                    'button',
                    {
                      type: 'button',
                      onClick: () => setConfirmClear(true),
                      style: Object.assign({}, btnStyle(false), { alignSelf: 'flex-start', color: 'var(--dsw-alias-state-error-primary)' }),
                    },
                    t('clearCompleted', { count: completedCount }),
                  )
                : h(
                    'div',
                    { style: { display: 'flex', gap: '6px', alignItems: 'center' } },
                    h(
                      'button',
                      {
                        type: 'button',
                        onClick: () => {
                          setConfirmClear(false);
                          void store.clearCompletedTasks(t);
                        },
                        style: {
                          border: 'none',
                          borderRadius: '6px',
                          background: '#dc2626',
                          color: '#ffffff',
                          font: 'inherit',
                          fontSize: '11px',
                          fontWeight: 600,
                          padding: '4px 9px',
                          cursor: 'pointer',
                        },
                      },
                      t('confirmClearCompleted', { count: completedCount }),
                    ),
                    h('button', { type: 'button', onClick: () => setConfirmClear(false), style: btnStyle(false) }, t('cancel')),
                  )
              : null,
          ),
        ),
      );
    }

    function ProjectDrawerView({ ctx, store, snap, projectKey, isDark, composerBridge, panelRef, t, isZh }) {
      const [kind, setKind] = React.useState('task');
      const [text, setText] = React.useState('');
      const [dueDate, setDueDate] = React.useState('');
      const [importance, setImportance] = React.useState('normal');
      const [search, setSearch] = React.useState('');
      const [sortBy, setSortBy] = React.useState(snap.config.defaultSort || 'importance');
      const [monthFilter, setMonthFilter] = React.useState('');
      const [segment, setSegment] = React.useState('all');
      const inputRef = React.useRef(null);
      const compact = snap.config.cardDensity === 'compact';

      React.useEffect(() => {
        const raf = requestAnimationFrame(() => inputRef.current?.focus());
        return () => cancelAnimationFrame(raf);
      }, [projectKey]);

      const displayName = projectKey === '__ungrouped__' ? t('ungrouped') : projectKey;
      const projectItems = snap.notes.filter((n) =>
        projectKey === '__ungrouped__' ? !n.project : n.project === projectKey,
      );
      const availableMonths = collectAvailableMonths(projectItems);
      useReconcileMonthFilter(monthFilter, setMonthFilter, availableMonths);

      const q = search.trim().toLowerCase();
      const filtered = sortItemsClient(
        projectItems.filter((n) => {
          if (!matchesMonthFilter(n, monthFilter)) return false;
          if (!q) return true;
          return n.text.toLowerCase().includes(q) || (n.dueDate && n.dueDate.includes(q));
        }),
        sortBy,
      );

      async function addInDrawer() {
        const val = text.trim();
        if (!val) return;
        const ws = getActiveWorkspaceContext(ctx);
        try {
          await store.add({
            kind,
            text: val,
            dueDate: kind === 'task' ? dueDate : '',
            project: projectKey === '__ungrouped__' ? '' : projectKey,
            importance,
            starred: importance === 'critical',
            workspace: ws.workspaceName,
            sourceSessionId: ws.sessionId,
          });
          setText('');
          setDueDate('');
        } catch {
          /* keep input so the user can retry */
        }
      }

      const controlStyle = {
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '6px',
        background: 'var(--dsw-alias-bg-base)',
        color: 'var(--dsw-alias-label-primary)',
        font: 'inherit',
        fontSize: '11px',
        padding: '4px 5px',
      };

      return h(
        'div',
        {
          ref: panelRef,
          style: {
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            minHeight: 0,
            background: 'var(--dsw-alias-bg-base)',
            color: 'var(--dsw-alias-label-primary)',
          },
        },
        h(
          'div',
          {
            style: {
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              padding: '8px 10px',
              borderBottom: '1px solid var(--dsw-alias-border-l1)',
              background: 'var(--dsw-alias-bg-layer-1)',
            },
          },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 } },
            h(
              'button',
              {
                type: 'button',
                onClick: () => store.closeDrawer(),
                style: {
                  border: '1px solid var(--dsw-alias-border-l1)',
                  borderRadius: '6px',
                  background: 'transparent',
                  color: 'var(--dsw-alias-label-primary)',
                  font: 'inherit',
                  fontSize: '11.5px',
                  padding: '2px 7px',
                  cursor: 'pointer',
                  flexShrink: 0,
                },
              },
              '\u2190 ' + t('backToWall'),
            ),
            h('strong', { style: { fontSize: '12.5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, displayName),
          ),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 } },
            h('span', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } }, String(projectItems.length)),
            snap.hostMode ? h(ExportMenu, { projectKey, store, t, compact: false }) : null,
          ),
        ),
        h(
          'div',
          { style: { flexShrink: 0, padding: '8px 10px', borderBottom: '1px solid var(--dsw-alias-border-l1)', display: 'flex', flexDirection: 'column', gap: '6px' } },
          h(
            'div',
            { style: { display: 'flex', gap: '4px' } },
            ['note', 'task'].map((k) =>
              h(
                'button',
                {
                  key: k,
                  type: 'button',
                  onClick: () => setKind(k),
                  style: {
                    border: '1px solid ' + (kind === k ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l1)'),
                    borderRadius: '6px',
                    background: kind === k ? 'var(--dsw-alias-bg-layer-2)' : 'transparent',
                    color: kind === k ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-secondary)',
                    font: 'inherit',
                    fontSize: '11px',
                    fontWeight: kind === k ? 700 : 400,
                    padding: '2px 9px',
                    cursor: 'pointer',
                  },
                },
                k === 'task' ? t('taskKind') : t('noteKind'),
              ),
            ),
          ),
          h('textarea', {
            ref: inputRef,
            value: text,
            rows: 2,
            placeholder: kind === 'task' ? t('placeholderTask') : t('placeholderNote'),
            onChange: (e) => setText(e.target.value),
            onKeyDown: (e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                addInDrawer();
              }
            },
            style: {
              width: '100%',
              boxSizing: 'border-box',
              border: '1px solid var(--dsw-alias-border-l1)',
              borderRadius: '7px',
              background: 'var(--dsw-alias-bg-layer-2)',
              color: 'var(--dsw-alias-label-primary)',
              font: 'inherit',
              fontSize: '12px',
              padding: '6px 8px',
              resize: 'vertical',
            },
          }),
          kind === 'task'
            ? h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
                h('span', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)', flexShrink: 0 } }, t('dueDateLabel')),
                h('input', {
                  type: 'date',
                  value: dueDate,
                  'aria-label': t('dueDateLabel'),
                  onChange: (e) => setDueDate(e.target.value),
                  style: {
                    flex: '1 1 0%',
                    minWidth: 0,
                    border: '1px solid var(--dsw-alias-border-l1)',
                    borderRadius: '6px',
                    background: 'var(--dsw-alias-bg-layer-2)',
                    color: 'var(--dsw-alias-label-primary)',
                    font: 'inherit',
                    fontSize: '11.5px',
                    padding: '3px 6px',
                  },
                }),
                dueDate
                  ? h(
                      'button',
                      {
                        type: 'button',
                        title: t('clearDate'),
                        'aria-label': t('clearDate'),
                        onClick: () => setDueDate(''),
                        style: {
                          border: '1px solid var(--dsw-alias-border-l1)',
                          borderRadius: '6px',
                          background: 'transparent',
                          color: 'var(--dsw-alias-label-secondary)',
                          font: 'inherit',
                          fontSize: '11px',
                          padding: '2px 6px',
                          cursor: 'pointer',
                        },
                      },
                      '\u00d7',
                    )
                  : null,
              )
            : null,
          h(
            'div',
            { style: { display: 'flex', gap: '6px', alignItems: 'center' } },
            h(
              'select',
              {
                value: importance,
                'aria-label': t('importance'),
                onChange: (e) => setImportance(e.target.value),
                style: {
                  border: '1px solid var(--dsw-alias-border-l1)',
                  borderRadius: '6px',
                  background: 'var(--dsw-alias-bg-layer-2)',
                  color: 'var(--dsw-alias-label-primary)',
                  font: 'inherit',
                  fontSize: '11.5px',
                  padding: '4px 6px',
                },
              },
              IMPORTANCE_ORDER.map((imp) => h('option', { key: imp, value: imp }, t('imp_' + imp))),
            ),
            h(
              'button',
              {
                type: 'button',
                onClick: addInDrawer,
                style: {
                  marginLeft: 'auto',
                  border: 'none',
                  borderRadius: '7px',
                  background: 'var(--dsw-alias-brand-primary)',
                  color: 'var(--dsw-alias-bg-base)',
                  font: 'inherit',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  padding: '4px 10px',
                  cursor: 'pointer',
                },
              },
              t('add'),
            ),
          ),
          h('input', {
            value: search,
            type: 'search',
            placeholder: t('searchPlaceholder'),
            onChange: (e) => setSearch(e.target.value),
            style: Object.assign({}, controlStyle, { width: '100%', boxSizing: 'border-box', fontSize: '11.5px', padding: '4px 7px' }),
          }),
          h(
            'div',
            { style: { display: 'flex', gap: '5px' } },
            h(
              'select',
              {
                value: sortBy,
                onChange: (e) => setSortBy(e.target.value),
                style: Object.assign({}, controlStyle, { flex: '1 1 0%', minWidth: 0 }),
              },
              h('option', { value: 'importance' }, t('sortImportance')),
              h('option', { value: 'date-asc' }, t('sortDateAsc')),
              h('option', { value: 'date-desc' }, t('sortDateDesc')),
              h('option', { value: 'newest' }, t('sortNewest')),
              h('option', { value: 'updated' }, t('sortUpdated')),
            ),
            h(
              'select',
              {
                value: monthFilter,
                'aria-label': t('monthFilterLabel'),
                onChange: (e) => setMonthFilter(e.target.value),
                style: Object.assign({}, controlStyle, { flex: '1 1 0%', minWidth: 0 }),
              },
              h('option', { value: '' }, t('allMonths')),
              h('option', { value: '__none__' }, t('noDateOption')),
              availableMonths.map(({ ym, count }) =>
                h('option', { key: ym, value: ym }, formatMonthOption(ym, count, isZh)),
              ),
            ),
          ),
        ),
        h(
          'div',
          {
            style: {
              flex: '1 1 0%',
              minHeight: 0,
              overflowY: 'auto',
              overflowX: 'hidden',
              overscrollBehavior: 'contain',
              scrollbarWidth: 'thin',
              padding: '9px 10px',
            },
          },
          h(ProjectItemsList, {
            items: filtered,
            projectKey,
            segment,
            onChangeSegment: setSegment,
            store,
            snap,
            isDark,
            compact,
            onInsertChat: (txt) => void insertTextIntoChat(ctx, txt, store, composerBridge, t),
            t,
            emptyMessage: t('noMatch'),
          }),
        ),
      );
    }

    function NotesMainPanel({ ctx, store, composerBridge, panelRef, t, isZh = false, isOverlay = false, onCloseOverlay }) {
      const snap = useStoreSnapshot(store);
      const wsContext = getActiveWorkspaceContext(ctx);
      const [kind, setKind] = React.useState(snap.config.defaultKind || 'note');
      const [text, setText] = React.useState('');
      const [dueDate, setDueDate] = React.useState('');
      const [project, setProject] = React.useState('');
      const [importance, setImportance] = React.useState('normal');
      const [starred, setStarred] = React.useState(false);
      const [search, setSearch] = React.useState('');
      const [sortBy, setSortBy] = React.useState(snap.config.defaultSort || 'importance');
      const [monthFilter, setMonthFilter] = React.useState('');
      const composerRef = React.useRef(null);
      const prevFocusTickRef = React.useRef(snap.focusTick);
      const userEditedProjectRef = React.useRef(false);

      React.useEffect(() => {
        if (snap.config.defaultKind) setKind(snap.config.defaultKind);
      }, [snap.config.defaultKind]);

      React.useEffect(() => {
        if (snap.config.defaultSort) setSortBy(snap.config.defaultSort);
      }, [snap.config.defaultSort]);

      React.useEffect(() => {
        if (
          snap.config.autoFillWorkspace &&
          wsContext.workspaceName &&
          !userEditedProjectRef.current &&
          !project.trim()
        ) {
          setProject(wsContext.workspaceName);
        }
      }, [snap.config.autoFillWorkspace, wsContext.workspaceName, project]);

      React.useEffect(() => {
        if (snap.prefillProject !== null) {
          userEditedProjectRef.current = true;
          setProject(snap.prefillProject);
          store.clearPrefillProject();
        }
      }, [snap.prefillProject, store]);

      React.useEffect(() => {
        if (snap.drawerProject || snap.settingsOpen) return;
        if (snap.focusTick === prevFocusTickRef.current && !isOverlay) return;
        prevFocusTickRef.current = snap.focusTick;
        const focusInput = () => composerRef.current?.focus?.();
        focusInput();
        const raf = requestAnimationFrame(focusInput);
        const timer = setTimeout(focusInput, 50);
        return () => {
          cancelAnimationFrame(raf);
          clearTimeout(timer);
        };
      }, [snap.focusTick, snap.drawerProject, snap.settingsOpen, isOverlay]);

      const isDark = useIsDarkTheme(ctx);
      if (snap.settingsOpen) {
        return h(SettingsView, { store, snap, panelRef, t });
      }
      if (snap.drawerProject) {
        return h(ProjectDrawerView, { ctx, store, snap, projectKey: snap.drawerProject, isDark, composerBridge, panelRef, t, isZh });
      }

      const compact = snap.config.cardDensity === 'compact';
      const allItems = snap.notes;
      const maxNotes = snap.config.maxNotes || DEFAULT_MAX_NOTES;
      const isAtCap = allItems.length >= maxNotes;
      const secondaryShortcut = snap.config.secondaryShortcut || DEFAULT_SECONDARY_SHORTCUT;
      const csvPathLabel = snap.config.csvFilePath || '~/.dsh/sticky-notes/sticky-notes.csv';
      const availableMonths = collectAvailableMonths(allItems);
      useReconcileMonthFilter(monthFilter, setMonthFilter, availableMonths);

      const projectOrder = [];
      const allGroups = new Map();
      for (const n of allItems) {
        const key = n.project ? n.project : '__ungrouped__';
        if (!allGroups.has(key)) {
          allGroups.set(key, []);
          projectOrder.push(key);
        }
        allGroups.get(key).push(n);
      }
      const namedProjects = projectOrder.filter((k) => k !== '__ungrouped__');

      const q = search.trim().toLowerCase();
      const searchedItems = sortItemsClient(
        allItems.filter((n) => {
          if (!matchesMonthFilter(n, monthFilter)) return false;
          if (!q) return true;
          return (
            n.text.toLowerCase().includes(q) ||
            (n.project || '').toLowerCase().includes(q) ||
            (n.dueDate && n.dueDate.includes(q))
          );
        }),
        sortBy,
      );

      const criticalItems = searchedItems.filter((n) => n.importance === 'critical' && !n.completed);
      const showCriticalBox =
        snap.filter === '__critical__' ||
        (snap.filter === null &&
          (snap.config.criticalVisibility !== 'when-present' || criticalItems.length > 0));

      const filteredOrder = [];
      const filteredGroups = new Map();
      for (const n of searchedItems) {
        const key = n.project ? n.project : '__ungrouped__';
        if (!filteredGroups.has(key)) {
          filteredGroups.set(key, []);
          filteredOrder.push(key);
        }
        filteredGroups.get(key).push(n);
      }

      const visibleProjectKeys =
        snap.filter === '__critical__'
          ? []
          : snap.filter !== null
            ? filteredOrder.filter((k) => k === snap.filter)
            : filteredOrder;

      async function submit() {
        const value = text.trim();
        if (!value) return;
        const targetProject =
          project.trim() || (snap.config.autoFillWorkspace ? wsContext.workspaceName : '');
        try {
          await store.add({
            kind,
            text: value,
            dueDate: kind === 'task' ? dueDate : '',
            project: targetProject,
            importance,
            starred: starred || importance === 'critical',
            workspace: wsContext.workspaceName,
            sourceSessionId: wsContext.sessionId,
          });
          setText('');
          setDueDate('');
          setStarred(false);
          userEditedProjectRef.current = false;
        } catch {
          /* keep input so the user can retry */
        }
      }

      const fieldStyle = {
        width: '100%',
        boxSizing: 'border-box',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '7px',
        background: 'var(--dsw-alias-bg-layer-2)',
        color: 'var(--dsw-alias-label-primary)',
        font: 'inherit',
        fontSize: '12px',
        padding: '6px 8px',
        resize: 'vertical',
      };

      const filterSelectStyle = {
        flex: '1 1 0%',
        minWidth: 0,
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '6px',
        background: 'var(--dsw-alias-bg-layer-2)',
        color: 'var(--dsw-alias-label-primary)',
        font: 'inherit',
        fontSize: '11px',
        padding: '4px 5px',
      };

      const chipStyle = (active) => ({
        border: '1px solid ' + (active ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l1)'),
        borderRadius: '999px',
        background: active ? 'var(--dsw-alias-bg-layer-2)' : 'transparent',
        color: active ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-secondary)',
        font: 'inherit',
        fontSize: '10.5px',
        padding: '2px 7px',
        cursor: 'pointer',
      });

      const undoKind = snap.undo?.kind === 'trim' ? 'undoCapped' : 'undoDelete';

      return h(
        'div',
        {
          ref: panelRef,
          style: {
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            minHeight: 0,
            background: 'var(--dsw-alias-bg-base)',
            color: 'var(--dsw-alias-label-primary)',
            font: 'inherit',
          },
        },
        h(
          'div',
          {
            style: {
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '6px',
              padding: '7px 10px',
              borderBottom: '1px solid var(--dsw-alias-border-l1)',
              background: 'var(--dsw-alias-bg-layer-1)',
            },
          },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 } },
            h('strong', { style: { fontSize: '12.5px' } }, t('wallTitle')),
            h('span', { style: { fontSize: '10.5px', color: 'var(--dsw-alias-label-secondary)' } }, `${allItems.length} ${t('count')}`),
          ),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 } },
            snap.hostMode
              ? h(
                  'button',
                  {
                    type: 'button',
                    title: t('openMasterCsvTitle', { path: csvPathLabel }),
                    onClick: () => void store.openMasterCsv(t),
                    style: {
                      border: '1px solid var(--dsw-alias-border-l1)',
                      borderRadius: '5px',
                      background: 'var(--dsw-alias-bg-layer-2)',
                      color: 'var(--dsw-alias-label-primary)',
                      font: 'inherit',
                      fontSize: '10.5px',
                      fontWeight: 600,
                      padding: '2px 6px',
                      cursor: 'pointer',
                    },
                  },
                  t('openMasterCsv'),
                )
              : null,
            allItems.length > 0 && snap.hostMode ? h(ExportMenu, { projectKey: '__all__', store, t, compact: true }) : null,
            h(
              'button',
              {
                type: 'button',
                title: t('settingsTitle'),
                'aria-label': t('settingsTitle'),
                onClick: () => store.openSettings(),
                style: {
                  border: '1px solid var(--dsw-alias-border-l1)',
                  borderRadius: '5px',
                  background: 'transparent',
                  color: 'var(--dsw-alias-label-secondary)',
                  font: 'inherit',
                  fontSize: '12px',
                  padding: '1px 5px',
                  cursor: 'pointer',
                },
              },
              '\u2699',
            ),
            isOverlay && onCloseOverlay
              ? h(
                  'button',
                  {
                    type: 'button',
                    'aria-label': t('close'),
                    onClick: onCloseOverlay,
                    style: {
                      border: 'none',
                      borderRadius: '5px',
                      background: 'transparent',
                      color: 'var(--dsw-alias-label-secondary)',
                      font: 'inherit',
                      fontSize: '16px',
                      padding: '0 4px',
                      cursor: 'pointer',
                    },
                  },
                  '\u00d7',
                )
              : null,
          ),
        ),

        snap.persistError || isAtCap || snap.undo || snap.toast
          ? h(
              'div',
              { style: { flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '6px', padding: '8px 10px 0' } },
              snap.toast
                ? h('div', { style: { padding: '6px 8px', background: 'var(--dsw-alias-bg-layer-2)', border: '1px solid var(--dsw-alias-brand-primary)', borderRadius: '7px', fontSize: '11px' } }, snap.toast)
                : null,
              snap.persistError
                ? h('div', { style: { padding: '7px 8px', background: 'var(--dsw-alias-bg-layer-2)', border: '1px solid var(--dsw-alias-state-error-primary)', borderRadius: '7px', fontSize: '11px' } }, t('persistFailed'))
                : null,
              isAtCap
                ? h('div', { style: { padding: '7px 8px', background: 'var(--dsw-alias-bg-layer-2)', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '7px', color: 'var(--dsw-alias-label-secondary)', fontSize: '11px' } }, t('capNotice', { max: maxNotes }))
                : null,
              snap.undo
                ? h(
                    'div',
                    {
                      style: {
                        padding: '6px 8px',
                        background: 'var(--dsw-alias-bg-layer-1)',
                        border: '1px solid var(--dsw-alias-border-l1)',
                        borderRadius: '7px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      },
                    },
                    h('span', { style: { flex: '1 1 auto', fontSize: '11px' } }, t(undoKind)),
                    h(
                      'button',
                      {
                        type: 'button',
                        onClick: () => void store.restoreUndo(),
                        style: {
                          fontSize: '11px',
                          padding: '2px 7px',
                          borderRadius: '999px',
                          border: '1px solid var(--dsw-alias-border-l2)',
                          background: 'var(--dsw-alias-bg-base)',
                          color: 'var(--dsw-alias-label-primary)',
                          cursor: 'pointer',
                        },
                      },
                      t('undo'),
                    ),
                    h(
                      'button',
                      {
                        type: 'button',
                        onClick: () => void store.dismissUndo(),
                        style: { fontSize: '11px', padding: '2px 5px', border: 'none', background: 'transparent', color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer' },
                      },
                      t('dismiss'),
                    ),
                  )
                : null,
            )
          : null,

        snap.drafts.length > 0
          ? h(
              'div',
              {
                style: {
                  flexShrink: 0,
                  marginTop: '6px',
                  padding: '7px 10px',
                  borderTop: '1px solid var(--dsw-alias-border-l1)',
                  borderBottom: '1px solid var(--dsw-alias-border-l1)',
                  background: 'var(--dsw-alias-bg-layer-2)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  maxHeight: '175px',
                  overflowY: 'auto',
                },
              },
              h('div', { style: { fontSize: '11px', fontWeight: 700, color: 'var(--dsw-alias-brand-primary)' } }, t('pendingDrafts', { count: snap.drafts.length })),
              snap.drafts.map((d) => h(DraftCard, { key: d.draftId, draft: d, store, isDark, t })),
            )
          : null,

        h(
          'div',
          { style: { flexShrink: 0, padding: '8px 10px', borderBottom: '1px solid var(--dsw-alias-border-l1)' } },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '6px' } },
            ['note', 'task'].map((k) =>
              h(
                'button',
                {
                  key: k,
                  type: 'button',
                  onClick: () => setKind(k),
                  style: {
                    border: '1px solid ' + (kind === k ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l1)'),
                    borderRadius: '6px',
                    background: kind === k ? 'var(--dsw-alias-bg-layer-2)' : 'transparent',
                    color: kind === k ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-secondary)',
                    font: 'inherit',
                    fontSize: '11px',
                    fontWeight: kind === k ? 700 : 400,
                    padding: '2px 9px',
                    cursor: 'pointer',
                  },
                },
                k === 'task' ? t('taskKind') : t('noteKind'),
              ),
            ),
            wsContext.workspaceName && project.trim() !== wsContext.workspaceName
              ? h(
                  'button',
                  {
                    type: 'button',
                    onClick: () => {
                      userEditedProjectRef.current = true;
                      setProject(wsContext.workspaceName);
                    },
                    style: Object.assign({}, chipStyle(false), { marginLeft: 'auto' }),
                  },
                  t('useWorkspace', { name: wsContext.workspaceName }),
                )
              : null,
          ),
          h('textarea', {
            ref: composerRef,
            value: text,
            rows: 2,
            placeholder: kind === 'task' ? t('placeholderTask') : t('placeholderNote'),
            'aria-label': kind === 'task' ? t('placeholderTask') : t('placeholderNote'),
            onChange: (e) => setText(e.target.value),
            onKeyDown: (e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            },
            style: fieldStyle,
          }),
          kind === 'task'
            ? h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px' } },
                h('span', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)', flexShrink: 0 } }, t('dueDateLabel')),
                h('input', {
                  type: 'date',
                  value: dueDate,
                  'aria-label': t('dueDateLabel'),
                  onChange: (e) => setDueDate(e.target.value),
                  style: Object.assign({}, fieldStyle, { flex: '1 1 0%', minWidth: 0, fontSize: '11.5px', padding: '3px 6px', resize: 'none' }),
                }),
                dueDate
                  ? h(
                      'button',
                      {
                        type: 'button',
                        title: t('clearDate'),
                        'aria-label': t('clearDate'),
                        onClick: () => setDueDate(''),
                        style: {
                          flex: '0 0 auto',
                          border: '1px solid var(--dsw-alias-border-l1)',
                          borderRadius: '6px',
                          background: 'transparent',
                          color: 'var(--dsw-alias-label-secondary)',
                          font: 'inherit',
                          fontSize: '11px',
                          padding: '2px 6px',
                          cursor: 'pointer',
                        },
                      },
                      '\u00d7',
                    )
                  : null,
              )
            : null,
          h(
            'datalist',
            { id: 'sticky-notes-projects-list' },
            namedProjects.map((p) => h('option', { key: p, value: p })),
          ),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: '5px', marginTop: '6px' } },
            h('input', {
              value: project,
              type: 'text',
              list: 'sticky-notes-projects-list',
              placeholder: t('projectPlaceholder'),
              'aria-label': t('projectPlaceholder'),
              onChange: (e) => {
                userEditedProjectRef.current = true;
                setProject(e.target.value);
              },
              style: Object.assign({}, fieldStyle, { flex: '1 1 0%', minWidth: 0, fontSize: '11.5px', padding: '4px 7px' }),
            }),
            h(
              'select',
              {
                value: importance,
                'aria-label': t('importance'),
                onChange: (e) => setImportance(e.target.value),
                style: {
                  flex: '0 0 auto',
                  border: '1px solid var(--dsw-alias-border-l1)',
                  borderRadius: '7px',
                  background: 'var(--dsw-alias-bg-layer-2)',
                  color: 'var(--dsw-alias-label-primary)',
                  font: 'inherit',
                  fontSize: '11.5px',
                  padding: '4px 5px',
                },
              },
              IMPORTANCE_ORDER.map((imp) => h('option', { key: imp, value: imp }, t('imp_' + imp))),
            ),
            h(
              'button',
              {
                type: 'button',
                title: starred ? t('unstar') : t('star'),
                onClick: () => setStarred(!starred),
                style: {
                  flex: '0 0 auto',
                  border: '1px solid var(--dsw-alias-border-l1)',
                  borderRadius: '7px',
                  background: starred ? 'var(--dsw-alias-bg-layer-2)' : 'transparent',
                  color: starred ? '#ca8a04' : 'var(--dsw-alias-label-secondary)',
                  font: 'inherit',
                  fontSize: '13px',
                  padding: '3px 6px',
                  cursor: 'pointer',
                },
              },
              starred ? '\u2605' : '\u2606',
            ),
            h(
              'button',
              {
                type: 'button',
                onClick: submit,
                style: {
                  flex: '0 0 auto',
                  border: 'none',
                  borderRadius: '7px',
                  background: 'var(--dsw-alias-brand-primary)',
                  color: 'var(--dsw-alias-bg-base)',
                  font: 'inherit',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  padding: '5px 10px',
                  cursor: 'pointer',
                },
              },
              t('add'),
            ),
          ),
          h('div', { style: { fontSize: '10.5px', color: 'var(--dsw-alias-label-secondary)', marginTop: '4px' } }, t('hint', { shortcut: secondaryShortcut })),
        ),

        h(
          'div',
          { style: { flexShrink: 0, padding: '6px 10px', borderBottom: '1px solid var(--dsw-alias-border-l1)', display: 'flex', flexDirection: 'column', gap: '6px' } },
          h('input', {
            value: search,
            type: 'search',
            placeholder: t('searchPlaceholder'),
            onChange: (e) => setSearch(e.target.value),
            style: {
              width: '100%',
              boxSizing: 'border-box',
              border: '1px solid var(--dsw-alias-border-l1)',
              borderRadius: '6px',
              background: 'var(--dsw-alias-bg-layer-2)',
              color: 'var(--dsw-alias-label-primary)',
              font: 'inherit',
              fontSize: '11.5px',
              padding: '4px 7px',
            },
          }),
          h(
            'div',
            { style: { display: 'flex', gap: '5px' } },
            h(
              'select',
              {
                value: sortBy,
                onChange: (e) => setSortBy(e.target.value),
                style: filterSelectStyle,
              },
              h('option', { value: 'importance' }, t('sortImportance')),
              h('option', { value: 'date-asc' }, t('sortDateAsc')),
              h('option', { value: 'date-desc' }, t('sortDateDesc')),
              h('option', { value: 'newest' }, t('sortNewest')),
              h('option', { value: 'updated' }, t('sortUpdated')),
            ),
            h(
              'select',
              {
                value: monthFilter,
                'aria-label': t('monthFilterLabel'),
                onChange: (e) => setMonthFilter(e.target.value),
                style: filterSelectStyle,
              },
              h('option', { value: '' }, t('allMonths')),
              h('option', { value: '__none__' }, t('noDateOption')),
              availableMonths.map(({ ym, count }) =>
                h('option', { key: ym, value: ym }, formatMonthOption(ym, count, isZh)),
              ),
            ),
          ),
          projectOrder.length > 0 || snap.filter !== null
            ? h(
                'div',
                { style: { display: 'flex', flexWrap: 'wrap', gap: '5px', maxHeight: '58px', overflowY: 'auto' } },
                h('button', { type: 'button', onClick: () => store.setFilter(null), style: chipStyle(snap.filter === null) }, t('all')),
                h(
                  'button',
                  {
                    type: 'button',
                    onClick: () => store.setFilter(snap.filter === '__critical__' ? null : '__critical__'),
                    style: chipStyle(snap.filter === '__critical__'),
                  },
                  t('criticalChip'),
                ),
                projectOrder.map((key) => {
                  const label = key === '__ungrouped__' ? t('ungrouped') : key;
                  return h(
                    'button',
                    {
                      key,
                      type: 'button',
                      onClick: () => store.setFilter(snap.filter === key ? null : key),
                      style: chipStyle(snap.filter === key),
                    },
                    label,
                  );
                }),
              )
            : null,
        ),

        h(
          'div',
          {
            style: {
              flex: '1 1 0%',
              minHeight: 0,
              overflowY: 'auto',
              overflowX: 'hidden',
              overscrollBehavior: 'contain',
              scrollbarWidth: 'thin',
              padding: compact ? '8px 8px' : '10px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: compact ? '8px' : '10px',
            },
          },
          showCriticalBox
            ? h(
                'div',
                {
                  style: {
                    flexShrink: 0,
                    border: '1px solid ' + (isDark ? 'rgba(223, 209, 117, 0.35)' : 'rgba(180, 155, 40, 0.35)'),
                    borderRadius: '8px',
                    background: isDark ? 'rgba(254, 240, 138, 0.06)' : 'rgba(254, 240, 138, 0.22)',
                    padding: compact ? '8px' : '9px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: compact ? '10px' : '12px',
                    overflow: 'visible',
                  },
                },
                h(
                  'div',
                  {
                    style: {
                      fontSize: '11px',
                      fontWeight: 700,
                      color: isDark ? '#d4c36a' : '#7c6514',
                      letterSpacing: '0.02em',
                    },
                  },
                  t('criticalSectionTitle', { count: criticalItems.length }),
                ),
                criticalItems.length === 0
                  ? h(
                      'div',
                      { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)', opacity: 0.9 } },
                      t('criticalEmpty'),
                    )
                  : criticalItems.map((item) =>
                      h(ItemCard, {
                        key: 'crit-' + item.id,
                        store,
                        item,
                        isDark,
                        compact,
                        onInsertChat: (txt) => void insertTextIntoChat(ctx, txt, store, composerBridge, t),
                        t,
                      }),
                    ),
              )
            : null,

          snap.filter !== '__critical__' && visibleProjectKeys.length === 0
            ? h('div', { style: { padding: '14px 6px', fontSize: '11.5px', color: 'var(--dsw-alias-label-secondary)' } }, snap.filter || q || monthFilter ? t('noMatch') : t('empty'))
            : visibleProjectKeys.map((key) => {
                const groupItems = filteredGroups.get(key) || [];
                const displayItems =
                  snap.filter === null
                    ? groupItems.filter((n) => !(n.importance === 'critical' && !n.completed))
                    : groupItems;
                const tasksInGroup = groupItems.filter((n) => n.kind === 'task');
                const openTasksCount = tasksInGroup.filter((n) => !n.completed).length;
                const critCount = groupItems.filter((n) => n.importance === 'critical' && !n.completed).length;
                const collapsed = Boolean(snap.collapsedProjects[key]);
                const label = key === '__ungrouped__' ? t('ungrouped') : key;
                const seg = snap.projectSegments[key] || 'all';

                return h(
                  'div',
                  {
                    key,
                    style: {
                      flexShrink: 0,
                      border: '1px solid var(--dsw-alias-border-l1)',
                      borderRadius: '9px',
                      background: 'var(--dsw-alias-bg-layer-1)',
                      overflow: 'visible',
                    },
                  },
                  h(
                    'div',
                    {
                      style: {
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '6px 7px',
                        borderBottom: collapsed ? 'none' : '1px solid var(--dsw-alias-border-l1)',
                      },
                    },
                    h(
                      'button',
                      {
                        type: 'button',
                        'aria-expanded': collapsed ? 'false' : 'true',
                        onClick: () => store.toggleCollapsed(key),
                        style: {
                          flex: '1 1 0%',
                          minWidth: 0,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          border: 'none',
                          background: 'transparent',
                          color: 'var(--dsw-alias-label-primary)',
                          font: 'inherit',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          textAlign: 'left',
                          padding: 0,
                          cursor: 'pointer',
                        },
                      },
                      h('span', { 'aria-hidden': true, style: { flexShrink: 0 } }, collapsed ? '\u25b8' : '\u25be'),
                      h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, label),
                      h(
                        'span',
                        { style: { fontSize: '10.5px', fontWeight: 400, color: 'var(--dsw-alias-label-secondary)', flexShrink: 0 } },
                        tasksInGroup.length > 0 ? `(${openTasksCount}/${tasksInGroup.length} \u2022 ${groupItems.length})` : `(${groupItems.length})`,
                      ),
                      critCount > 0
                        ? h(
                            'span',
                            {
                              style: {
                                fontSize: '9.5px',
                                fontWeight: 700,
                                padding: '1px 5px',
                                borderRadius: '999px',
                                background: '#dfd175',
                                color: '#2b2410',
                                flexShrink: 0,
                              },
                            },
                            String(critCount),
                          )
                        : null,
                    ),
                    h(
                      'button',
                      {
                        type: 'button',
                        title: t('quickAddInProject', { project: label }),
                        onClick: () => {
                          userEditedProjectRef.current = true;
                          setProject(key === '__ungrouped__' ? '' : key);
                          composerRef.current?.focus?.();
                        },
                        style: {
                          flexShrink: 0,
                          border: '1px solid var(--dsw-alias-border-l1)',
                          borderRadius: '5px',
                          background: 'transparent',
                          color: 'var(--dsw-alias-label-secondary)',
                          font: 'inherit',
                          fontSize: '11px',
                          padding: '1px 5px',
                          cursor: 'pointer',
                        },
                      },
                      '+',
                    ),
                    snap.hostMode ? h(ExportMenu, { projectKey: key, store, t, compact: true }) : null,
                    h(
                      'button',
                      {
                        type: 'button',
                        title: t('openDrawerTitle'),
                        onClick: () => store.openDrawer(key),
                        style: {
                          flexShrink: 0,
                          border: '1px solid var(--dsw-alias-border-l1)',
                          borderRadius: '5px',
                          background: 'var(--dsw-alias-bg-layer-2)',
                          color: 'var(--dsw-alias-label-primary)',
                          font: 'inherit',
                          fontSize: '10px',
                          padding: '2px 5px',
                          cursor: 'pointer',
                        },
                      },
                      t('openDrawer'),
                    ),
                  ),
                  collapsed
                    ? null
                    : h(
                        'div',
                        { style: { padding: compact ? '6px' : '7px' } },
                        h(ProjectItemsList, {
                          items: displayItems,
                          projectKey: key,
                          segment: seg,
                          onChangeSegment: (nextSeg) => store.setProjectSegment(key, nextSeg),
                          store,
                          snap,
                          isDark,
                          compact,
                          onInsertChat: (txt) => void insertTextIntoChat(ctx, txt, store, composerBridge, t),
                          t,
                          emptyMessage: snap.filter === null && critCount > 0 ? t('criticalOnlyInProject') : t('noMatch'),
                        }),
                      ),
                );
              }),
        ),
      );
    }

    /* ------------------------------------------------------------------ *
     * Right Dock Wrappers & Fallback Overlay (when no session mounted)
     * ------------------------------------------------------------------ */

    function RightDockTitle({ store, localeBridge }) {
      const snap = useStoreSnapshot(store);
      const { t } = useLocaleBridge(localeBridge);
      const pending = snap.drafts.length;
      return h(
        'span',
        { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } },
        noteIcon,
        h('span', null, t('wallTitle')),
        pending > 0
          ? h('span', { style: { fontSize: '10px', fontWeight: 700, padding: '1px 5px', borderRadius: '999px', background: '#dc2626', color: '#ffffff' } }, `+${pending}`)
          : null,
      );
    }

    function RightDockBody({ ctx, store, composerBridge, localeBridge, panelRef, tabProps }) {
      const { t, isZh } = useLocaleBridge(localeBridge);
      const tabInfo = typeof tabProps?.useTabInfo === 'function' ? tabProps.useTabInfo() : null;
      const isVisible = tabInfo ? Boolean(tabInfo.tab?.active && tabInfo.sidebar?.expanded) : false;
      const prevVisibleRef = React.useRef(isVisible);

      React.useEffect(() => {
        const wasVisible = prevVisibleRef.current;
        prevVisibleRef.current = isVisible;
        if (!wasVisible && isVisible) store.requestFocusComposer();
      }, [isVisible, store]);

      return h(NotesMainPanel, { ctx, store, composerBridge, panelRef, t, isZh, isOverlay: false });
    }

    function FallbackOverlayWall({ ctx, store, composerBridge, localeBridge, panelRef }) {
      const snap = useStoreSnapshot(store);
      const { t, isZh } = useLocaleBridge(localeBridge);
      if (!snap.overlayOpen) return null;

      const width = snap.config.wallWidthPx || DEFAULT_WALL_WIDTH_PX;
      return h(
        'div',
        {
          role: 'dialog',
          'aria-label': t('wallTitle'),
          style: {
            position: 'fixed',
            left: '14px',
            bottom: '54px',
            top: '90px',
            width: `min(${width}px, calc(100vw - 28px))`,
            border: '1px solid var(--dsw-alias-border-l2)',
            borderRadius: '10px',
            boxShadow: '0 14px 38px rgba(0, 0, 0, 0.34)',
            overflow: 'hidden',
            zIndex: 45,
            pointerEvents: 'auto',
          },
        },
        h(NotesMainPanel, {
          ctx,
          store,
          composerBridge,
          panelRef,
          t,
          isZh,
          isOverlay: true,
          onCloseOverlay: () => store.setOverlayOpen(false),
        }),
      );
    }

    function LeftTriggerContainer({ ctx, store, localeBridge, wide }) {
      const { t } = useLocaleBridge(localeBridge);
      return h(NotesButton, { ctx, store, wide, t });
    }

    /* ------------------------------------------------------------------ *
     * Chat -> Note/Task Action Menu
     * ------------------------------------------------------------------ */

    function SaveFromChatButton({ ctx, store, localeBridge, ownerProps }) {
      const { t } = useLocaleBridge(localeBridge);
      const [menuOpen, setMenuOpen] = React.useState(false);
      const wrapRef = React.useRef(null);

      React.useEffect(() => {
        if (!menuOpen) return;
        const onDocDown = (e) => {
          if (wrapRef.current && !wrapRef.current.contains(e.target)) setMenuOpen(false);
        };
        document.addEventListener('mousedown', onDocDown);
        return () => document.removeEventListener('mousedown', onDocDown);
      }, [menuOpen]);

      function readMessageText() {
        const messageText =
          ownerProps && typeof ownerProps.text === 'string'
            ? ownerProps.text
            : ownerProps && ownerProps.message && typeof ownerProps.message.text === 'string'
              ? ownerProps.message.text
              : '';
        let selection = '';
        try {
          selection = window.getSelection ? String(window.getSelection() || '').trim() : '';
        } catch {
          selection = '';
        }
        /*
         * Honour a selection only when it is a snippet of THIS message. A stale selection
         * elsewhere on the page used to win over the message the button was clicked on.
         */
        if (selection && messageText && messageText.includes(selection)) return selection;
        return (messageText || selection).trim();
      }

      const checklistItems = menuOpen ? extractChecklistLines(readMessageText()) : [];

      async function saveItem(kind) {
        const text = readMessageText();
        if (!text) return;
        const ws = getActiveWorkspaceContext(ctx);
        try {
          await store.add({
            kind,
            text,
            project: ws.workspaceName,
            importance: 'normal',
            starred: false,
            sourceSessionId: ownerProps?.sessionId || ws.sessionId,
            workspace: ws.workspaceName,
          });
          setMenuOpen(false);
          openOrFocusStickyNotes(ctx, store, { toggleIfActive: false });
          store.showToast(kind === 'task' ? t('savedTaskToast') : t('savedNoteToast'));
        } catch {
          /* toast displayed */
        }
      }

      async function saveChecklist() {
        const items = extractChecklistLines(readMessageText());
        if (items.length === 0) return;
        const ws = getActiveWorkspaceContext(ctx);
        try {
          await store.addBatch(
            items.map((it) => ({
              kind: 'task',
              text: it.text,
              completed: it.completed,
              project: ws.workspaceName,
              importance: 'normal',
              starred: false,
              sourceSessionId: ownerProps?.sessionId || ws.sessionId,
              workspace: ws.workspaceName,
            })),
          );
          setMenuOpen(false);
          openOrFocusStickyNotes(ctx, store, { toggleIfActive: false });
          store.showToast(t('extractedTasksToast', { count: items.length }));
        } catch {
          /* toast displayed */
        }
      }

      const itemBtnStyle = {
        textAlign: 'left',
        border: 'none',
        borderRadius: '5px',
        background: 'transparent',
        color: 'var(--dsw-alias-label-primary)',
        font: 'inherit',
        fontSize: '12px',
        padding: '5px 8px',
        cursor: 'pointer',
      };

      return h(
        'div',
        { ref: wrapRef, style: { position: 'relative', display: 'inline-flex' } },
        h(
          'button',
          {
            type: 'button',
            title: t('saveFromChatTitle'),
            'aria-label': t('saveFromChatTitle'),
            onClick: () => setMenuOpen(!menuOpen),
            style: {
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              border: '1px solid transparent',
              borderRadius: '6px',
              background: 'transparent',
              color: 'var(--dsw-alias-label-secondary)',
              font: 'inherit',
              fontSize: '12px',
              padding: '2px 6px',
              cursor: 'pointer',
            },
          },
          noteIcon,
        ),
        menuOpen
          ? h(
              'div',
              {
                style: {
                  position: 'absolute',
                  bottom: '100%',
                  right: 0,
                  marginBottom: '4px',
                  minWidth: '170px',
                  background: 'var(--dsw-alias-bg-overlay)',
                  border: '1px solid var(--dsw-alias-border-l2)',
                  borderRadius: '8px',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
                  padding: '4px',
                  zIndex: 70,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                },
              },
              h('button', { type: 'button', onClick: () => void saveItem('note'), style: itemBtnStyle }, t('saveAsNote')),
              h('button', { type: 'button', onClick: () => void saveItem('task'), style: itemBtnStyle }, t('saveAsTask')),
              checklistItems.length > 0
                ? h(
                    'button',
                    {
                      type: 'button',
                      onClick: () => void saveChecklist(),
                      style: Object.assign({}, itemBtnStyle, {
                        borderTop: '1px solid var(--dsw-alias-border-l1)',
                        color: 'var(--dsw-alias-brand-primary)',
                        fontWeight: 600,
                      }),
                    },
                    t('extractChecklist', { count: checklistItems.length }),
                  )
                : null,
            )
          : null,
      );
    }

    /* ------------------------------------------------------------------ *
     * Client Plugin Export (Cordis effect-managed lifecycle)
     * ------------------------------------------------------------------ */

    return {
      inject: ['slots'],
      apply(ctx) {
        const store = createStore();
        const localeBridge = createLocaleBridge();
        const composerBridge = createComposerBridge();
        const panelRef = { current: null };

        ctx.inject(['locale'], (locCtx) => {
          locCtx.effect(() => localeBridge.attach(locCtx), 'sticky-notes:locale');
        });

        ctx.inject(['sidebarRightTabs', 'slots'], (rightCtx) => {
          rightCtx.effect(() => {
            const disposers = [];

            disposers.push(
              rightCtx.sidebarRightTabs.register({
                id: TAB_ID,
                kind: TAB_KIND,
                priority: 'extension',
                title: () => localeBridge.t('wallTitle'),
                guide: [
                  {
                    id: TAB_ID,
                    order: 65,
                    title: () => localeBridge.t('wallTitle'),
                    description: () => localeBridge.t('guideDescription'),
                    icon: GuideIcon,
                  },
                ],
                keepMounted: true,
              }),
            );

            disposers.push(
              rightCtx.slots.inject('sidebar.right.pane.tab', () =>
                rightCtx.slots.register({ name: 'sidebar.right.pane.tab', key: TAB_ID }, (tabProps) =>
                  h(RightDockBody, { ctx, store, composerBridge, localeBridge, panelRef, tabProps }),
                ),
              ),
            );

            disposers.push(
              rightCtx.slots.inject('sidebar.right.pane.tab.title', () =>
                rightCtx.slots.register({ name: 'sidebar.right.pane.tab.title', key: TAB_ID }, (tabProps) =>
                  h(RightDockTitle, { store, localeBridge, tabProps }),
                ),
              ),
            );

            return () => {
              for (const dispose of disposers) {
                try {
                  if (typeof dispose === 'function') dispose();
                } catch {
                  /* ignore */
                }
              }
            };
          }, 'sticky-notes:right-dock');
        });

        ctx.effect(() => {
          const disposers = [];
          disposers.push(store.startLiveSync());

          function onKeyDown(e) {
            if (e.defaultPrevented) return;
            const snap = store.getSnapshot();
            const secondary = snap.config.secondaryShortcut || DEFAULT_SECONDARY_SHORTCUT;
            const typing = isEditableTarget(e.target);
            const isPrimary = isPrimaryShortcutEvent(e, typing);
            const isSecondary =
              shortcutAllowsTyping(e, typing) && matchesShortcut(e, secondary);

            if (isPrimary || isSecondary) {
              e.preventDefault();
              e.stopPropagation();
              openOrFocusStickyNotes(ctx, store, { toggleIfActive: false });
              return;
            }

            if (e.key === 'Escape') {
              const focusInsidePanel = Boolean(
                panelRef.current && document.activeElement && panelRef.current.contains(document.activeElement),
              );
              if (snap.settingsOpen && focusInsidePanel) {
                store.closeSettings();
              } else if (snap.drawerProject && focusInsidePanel) {
                store.closeDrawer();
              } else if (snap.overlayOpen) {
                const activeTag = document.activeElement?.tagName;
                if (activeTag !== 'TEXTAREA' && activeTag !== 'INPUT' && activeTag !== 'SELECT') {
                  store.setOverlayOpen(false);
                }
              }
            }
          }
          window.addEventListener('keydown', onKeyDown, true);
          disposers.push(() => window.removeEventListener('keydown', onKeyDown, true));

          try {
            disposers.push(
              ctx.slots.inject('conversation.input.left', () =>
                ctx.slots.register(
                  { name: 'conversation.input.left', id: 'sticky-notes-input-bridge', order: 999 },
                  (ownerProps) => h(ComposerBridgeComponent, { bridge: composerBridge, ownerProps }),
                ),
              ),
            );
          } catch {
            /* slot unavailable in minimal profile */
          }

          disposers.push(
            ctx.slots.inject('sidebar.footer.action', () =>
              ctx.slots.register(
                {
                  name: 'sidebar.footer.action',
                  id: 'sticky-notes-button',
                  order: 10,
                  label: () =>
                    localeBridge.t('buttonTitle', {
                      shortcut: store.getSnapshot().config.secondaryShortcut || DEFAULT_SECONDARY_SHORTCUT,
                    }),
                },
                (ownerProps) =>
                  h(LeftTriggerContainer, { ctx, store, localeBridge, wide: Boolean(ownerProps && ownerProps.wide) }),
              ),
            ),
          );

          disposers.push(
            ctx.slots.inject('shell.overlay', () =>
              ctx.slots.register(
                { name: 'shell.overlay', id: 'sticky-notes-fallback-overlay', order: 10, label: () => localeBridge.t('wallTitle') },
                () => h(FallbackOverlayWall, { ctx, store, composerBridge, localeBridge, panelRef }),
              ),
            ),
          );

          for (const slotName of ['conversation.chat.assistant-actions', 'conversation.chat.user-actions']) {
            try {
              disposers.push(
                ctx.slots.inject(slotName, () =>
                  ctx.slots.register(
                    { name: slotName, id: 'sticky-notes-save-from-chat', order: 35, label: () => localeBridge.t('saveFromChatTitle') },
                    (ownerProps) => h(SaveFromChatButton, { ctx, store, localeBridge, ownerProps }),
                  ),
                ),
              );
            } catch {
              /* slot unavailable in minimal profile */
            }
          }

          return () => {
            for (const dispose of disposers) {
              try {
                if (typeof dispose === 'function') dispose();
              } catch {
                /* ignore */
              }
            }
          };
        }, 'sticky-notes:client');
      },
    };
  },
});
