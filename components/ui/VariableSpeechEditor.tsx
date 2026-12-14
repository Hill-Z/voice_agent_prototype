// 话术输入框，沿用输入 / 选择变量的交互，并保存为 {{变量名}}。
import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent, MouseEvent, ReactElement } from 'react';
import type { BotVariable } from '../../types';

type SpeechVariable = Pick<BotVariable, 'id' | 'name' | 'description'>;

interface VariableSpeechEditorProps {
  label: string;
  placeholder: string;
  value: string;
  variables: SpeechVariable[];
  onChange: (value: string) => void;
  errorId?: string;
}

interface VariableSelection {
  start: number;
  end: number;
  query: string;
  activeIndex: number;
}

// 使用轻量的多行话术输入框，在输入 / 时浮出变量选项。
export default function VariableSpeechEditor({
  label,
  placeholder,
  value,
  variables,
  onChange,
  errorId,
}: VariableSpeechEditorProps): ReactElement {
  const id: string = useId();
  const hintId: string = id + '-hint';
  const listId: string = id + '-variables';
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [selection, setSelection] = useState<VariableSelection | null>(null);

  const query: string = selection?.query.toLowerCase() ?? '';
  const matches: SpeechVariable[] = selection ? variables.filter((variable: SpeechVariable): boolean =>
    variable.name.toLowerCase().includes(query)
    || (variable.description ?? '').toLowerCase().includes(query)
  ) : [];
  const activeOptionId: string | undefined = selection && matches.length > 0
    ? listId + '-' + selection.activeIndex
    : undefined;

  // 键盘移动到列表边缘时，保证当前选项仍可见。
  useEffect((): void => {
    if (activeOptionId) document.getElementById(activeOptionId)?.scrollIntoView({ block: 'nearest' });
  }, [activeOptionId]);

  // 记录新输入的斜杠，继续输入可按变量名或说明筛选。
  const handleInput = (event: ChangeEvent<HTMLTextAreaElement>): void => {
    const nextText: string = event.currentTarget.value;
    const caret: number = event.currentTarget.selectionStart;
    const inputEvent: Event = event.nativeEvent;
    onChange(nextText);

    if (inputEvent instanceof InputEvent && inputEvent.data === '/' && !/[/:]/.test(nextText.charAt(caret - 2))) {
      setSelection({ start: caret - 1, end: caret, query: '', activeIndex: 0 });
      return;
    }

    if (!selection) return;
    const triggerText: string = nextText.slice(selection.start, caret);
    const nextQuery: string = triggerText.slice(1);
    if (!triggerText.startsWith('/') || /[\s/]/.test(nextQuery)) {
      setSelection(null);
      return;
    }
    setSelection({ ...selection, end: caret, query: nextQuery, activeIndex: 0 });
  };

  // 替换 / 和搜索词，保留光标前后其他话术。
  const insertVariable = (variable: SpeechVariable): void => {
    if (!selection) return;
    const token: string = '{{' + variable.name.trim() + '}}';
    const nextCaret: number = selection.start + token.length;
    onChange(value.slice(0, selection.start) + token + value.slice(selection.end));
    setSelection(null);
    requestAnimationFrame((): void => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(nextCaret, nextCaret);
    });
  };

  // 支持方向键选项、回车插入和 Esc 收起，保留正常的光标移动。
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (!selection || event.nativeEvent.isComposing) return;

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        if (matches.length === 0) return;
        event.preventDefault();
        const direction: number = event.key === 'ArrowDown' ? 1 : -1;
        const activeIndex: number = (selection.activeIndex + direction + matches.length) % matches.length;
        setSelection({ ...selection, activeIndex });
        return;
      }
      case 'Enter': {
        const variable: SpeechVariable | undefined = matches[selection.activeIndex];
        if (!variable) return;
        event.preventDefault();
        insertVariable(variable);
        return;
      }
      case 'Escape':
        event.preventDefault();
        setSelection(null);
        return;
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'Home':
      case 'End':
        setSelection(null);
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-slate-700">
          <span className="mr-1 text-red-500" aria-hidden="true">*</span>{label}
        </label>
        <span id={hintId} className="text-xs text-slate-500">输入 / 插入变量</span>
      </div>
      <div className="relative">
        <textarea
          ref={inputRef}
          id={id}
          aria-autocomplete="list"
          aria-controls={selection ? listId : undefined}
          aria-activedescendant={activeOptionId}
          aria-invalid={Boolean(errorId)}
          aria-describedby={errorId ? hintId + ' ' + errorId : hintId}
          required
          rows={3}
          value={value}
          placeholder={placeholder}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          onBlur={(): void => setSelection(null)}
          onClick={(): void => setSelection(null)}
          className="block w-full resize-y rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
        {selection && (
          <div
            id={listId}
            role="listbox"
            aria-label="可插入变量"
            className="absolute bottom-full left-0 z-20 mb-1 max-h-44 w-72 max-w-full overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-md"
          >
            {matches.length === 0 && <p role="status" className="px-2 py-2 text-xs text-slate-500">没有可选变量</p>}
            {matches.map((variable: SpeechVariable, index: number): ReactElement => (
              <button
                key={variable.id}
                id={listId + '-' + index}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={index === selection.activeIndex}
                onMouseDown={(event: MouseEvent<HTMLButtonElement>): void => event.preventDefault()}
                onClick={(): void => insertVariable(variable)}
                className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50 aria-selected:bg-primary/5 aria-selected:text-primary"
              >
                {variable.description && <span className="truncate">{variable.description}</span>}
                <span className="truncate font-mono">{variable.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
