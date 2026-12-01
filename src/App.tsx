import { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { PistachioGridBackground } from './components/PistachioGridBackground';
import {
  buildShareUrl,
  decodeSharePayload,
  PERMANENT_ACCESS_NOTICE,
  type SharePayload,
} from './utils/shareEncoding';

type AppMode = 'compose' | 'view';

function readInitialShareState(): {
  mode: AppMode;
  payload: SharePayload | null;
  invalidUrl: boolean;
  isExternalShareLink: boolean;
} {
  const hash = window.location.hash;
  const search = window.location.search;
  const hasShareParam = hash.includes('share=') || search.includes('share=');

  if (!hasShareParam) {
    return {
      mode: 'compose',
      payload: null,
      invalidUrl: false,
      isExternalShareLink: false,
    };
  }

  const decoded = decodeSharePayload(hash || search);
  if (decoded) {
    return {
      mode: 'view',
      payload: decoded,
      invalidUrl: false,
      isExternalShareLink: true,
    };
  }

  return {
    mode: 'view',
    payload: null,
    invalidUrl: true,
    isExternalShareLink: true,
  };
}

export default function App() {
  const initial = readInitialShareState();

  const [mode, setMode] = useState<AppMode>(initial.mode);
  const [isExternalShareLink, setIsExternalShareLink] = useState<boolean>(
    initial.isExternalShareLink
  );
  const [receivedPayload, setReceivedPayload] = useState<SharePayload | null>(
    initial.payload
  );
  const [invalidShareLink, setInvalidShareLink] = useState<boolean>(
    initial.invalidUrl
  );

  // Compose state (kept separate so recipient view can never mutate shared data)
  const [codeInput, setCodeInput] = useState<string>('');
  const [messageInput, setMessageInput] = useState<string>('');
  const [maskCodeInput, setMaskCodeInput] = useState<boolean>(false);
  const [composeError, setComposeError] = useState<string>('');

  // Generated share output after hitting Send
  const [generatedShareUrl, setGeneratedShareUrl] = useState<string>('');
  const [lastSentPayload, setLastSentPayload] = useState<SharePayload | null>(
    null
  );

  // Manual link opener inside Recipient View when no URL payload is active
  const [manualLinkInput, setManualLinkInput] = useState<string>('');
  const [manualLinkError, setManualLinkError] = useState<string>('');

  // Copy feedback states
  const [copiedTarget, setCopiedTarget] = useState<
    'link' | 'code' | 'message' | null
  >(null);

  useEffect(() => {
    const syncFromLocation = () => {
      const hash = window.location.hash;
      const search = window.location.search;
      if (hash.includes('share=') || search.includes('share=')) {
        const decoded = decodeSharePayload(hash || search);
        setIsExternalShareLink(true);
        if (decoded) {
          setReceivedPayload(decoded);
          setInvalidShareLink(false);
          setMode('view');
        } else {
          setReceivedPayload(null);
          setInvalidShareLink(true);
          setMode('view');
        }
      }
    };

    window.addEventListener('hashchange', syncFromLocation);
    return () => window.removeEventListener('hashchange', syncFromLocation);
  }, []);

  // Block keyboard copy/select-all shortcuts when in Recipient View with a loaded dispatch
  useEffect(() => {
    if (mode !== 'view' || !receivedPayload) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey) {
        const key = event.key.toLowerCase();
        if (key === 'c' || key === 'x' || key === 'a') {
          event.preventDefault();
        }
      }
    };

    const handleGlobalCopy = (event: ClipboardEvent) => {
      event.preventDefault();
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('copy', handleGlobalCopy);
    document.addEventListener('cut', handleGlobalCopy);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('copy', handleGlobalCopy);
      document.removeEventListener('cut', handleGlobalCopy);
    };
  }, [mode, receivedPayload]);

  const handleCopy = async (
    text: string,
    target: 'link' | 'code' | 'message'
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      window.setTimeout(() => {
        setCopiedTarget((current) => (current === target ? null : current));
      }, 2000);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.setAttribute('readonly', '');
      temp.style.position = 'absolute';
      temp.style.left = '-9999px';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      setCopiedTarget(target);
      window.setTimeout(() => {
        setCopiedTarget((current) => (current === target ? null : current));
      }, 2000);
    }
  };

  const handleSend = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedCode = codeInput.trim();
    const trimmedMessage = messageInput.trim();

    if (!trimmedCode && !trimmedMessage) {
      setComposeError('Enter an access code or a message before sending.');
      return;
    }

    setComposeError('');
    const payload: SharePayload = {
      code: codeInput,
      message: messageInput,
      sentAt: new Date().toISOString(),
    };

    const shareUrl = buildShareUrl(payload);
    setGeneratedShareUrl(shareUrl);
    setLastSentPayload(payload);
  };

  const handleClearCompose = () => {
    setCodeInput('');
    setMessageInput('');
    setComposeError('');
    setGeneratedShareUrl('');
    setLastSentPayload(null);
  };

  const handleOpenRecipientPreview = () => {
    if (!lastSentPayload) return;
    setReceivedPayload(lastSentPayload);
    setInvalidShareLink(false);
    setMode('view');
  };

  const handleSwitchToCompose = () => {
    if (isExternalShareLink) return;
    setMode('compose');
  };

  const handleSwitchToView = () => {
    if (!receivedPayload && lastSentPayload) {
      setReceivedPayload(lastSentPayload);
      setInvalidShareLink(false);
    }
    setMode('view');
  };

  const handleLoadManualLink = (event: React.FormEvent) => {
    event.preventDefault();
    const decoded = decodeSharePayload(manualLinkInput);
    if (!decoded) {
      setManualLinkError(
        'Could not read that share link. Paste the complete Workbench share URL.'
      );
      return;
    }
    setManualLinkError('');
    setReceivedPayload(decoded);
    setInvalidShareLink(false);
  };

  const formattedSentTime = receivedPayload?.sentAt
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(receivedPayload.sentAt))
    : '';

  const blockDirectCopyProps = {
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onCopy: (e: React.ClipboardEvent) => e.preventDefault(),
    onCut: (e: React.ClipboardEvent) => e.preventDefault(),
    onDragStart: (e: React.DragEvent) => e.preventDefault(),
  };

  return (
    <div
      className="relative min-h-screen bg-black text-neutral-100 flex flex-col"
      onContextMenu={(e) => {
        if (mode === 'view' && !(e.target instanceof HTMLInputElement)) {
          e.preventDefault();
        }
      }}
    >
      <PistachioGridBackground />

      {/* Top Navigation Bar */}
      <header className="relative z-10 border-b border-[#BEF264]/20 bg-black/45 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <span className="text-base sm:text-lg font-semibold tracking-tight text-white truncate">
            Workbench Access Token Sharing System
          </span>

          {/* Show mode switch only for sender sessions, never on a shared recipient link */}
          {!isExternalShareLink && (
            <nav
              aria-label="Workspace mode"
              className="flex items-center gap-1 rounded-lg border border-[#BEF264]/25 bg-black/50 backdrop-blur-md p-1 shrink-0"
            >
              <button
                type="button"
                onClick={handleSwitchToCompose}
                className={`rounded-md px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BEF264] ${
                  mode === 'compose'
                    ? 'bg-[#BEF264] text-black font-semibold'
                    : 'text-neutral-300 hover:text-[#BEF264]'
                }`}
              >
                Compose &amp; Send
              </button>
              <button
                type="button"
                onClick={handleSwitchToView}
                className={`rounded-md px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BEF264] ${
                  mode === 'view'
                    ? 'bg-[#BEF264] text-black font-semibold'
                    : 'text-neutral-300 hover:text-[#BEF264]'
                }`}
              >
                Recipient View
              </button>
            </nav>
          )}
        </div>
      </header>

      {/* Main Responsive Grid Content */}
      <main className="relative z-10 flex-1">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
          {mode === 'compose' && !isExternalShareLink ? (
            <section aria-labelledby="compose-heading" className="grid grid-cols-1 gap-8">
              {/* Section Intro */}
              <div className="grid grid-cols-1 gap-2 max-w-2xl">
                <h1
                  id="compose-heading"
                  className="text-2xl sm:text-3xl font-semibold tracking-tight text-white [text-wrap:balance]"
                >
                  Send Access Code &amp; Message
                </h1>
                <p className="text-sm sm:text-base text-neutral-300 leading-relaxed">
                  Type the access code and accompanying message in the two columns below, then hit Send to generate a locked, read-only share link for your recipient.
                </p>
              </div>

              {/* Two-Column Compose Form */}
              <form
                onSubmit={handleSend}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6"
              >
                {/* Column 1: Access Code */}
                <div className="lg:col-span-6 flex flex-col rounded-xl border border-[#BEF264]/25 bg-black/40 backdrop-blur-md p-5 sm:p-6">
                  <div className="mb-3 flex items-center justify-between gap-4">
                    <label
                      htmlFor="access-code-input"
                      className="text-sm font-semibold text-[#BEF264]"
                    >
                      Access Code
                    </label>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs tabular-nums text-neutral-400">
                        {codeInput.length} chars
                      </span>
                      <button
                        type="button"
                        onClick={() => setMaskCodeInput((prev) => !prev)}
                        aria-label={
                          maskCodeInput ? 'Show access code' : 'Hide access code'
                        }
                        className="rounded-md border border-[#BEF264]/20 bg-black/40 px-2.5 py-1 text-xs font-medium text-neutral-300 hover:border-[#BEF264]/50 hover:text-[#BEF264] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BEF264]"
                      >
                        {maskCodeInput ? 'Show' : 'Hide'}
                      </button>
                    </div>
                  </div>

                  {maskCodeInput ? (
                    <input
                      id="access-code-input"
                      type="password"
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value)}
                      placeholder="WB-XXXX-XXXX-XXXX"
                      autoComplete="off"
                      spellCheck={false}
                      className="w-full flex-1 min-h-[200px] rounded-lg border border-[#BEF264]/20 bg-black/35 px-4 py-3.5 font-mono text-base sm:text-lg text-[#BEF264] placeholder:text-neutral-600 focus:border-[#BEF264] focus:outline-none focus:ring-1 focus:ring-[#BEF264]"
                    />
                  ) : (
                    <textarea
                      id="access-code-input"
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value)}
                      placeholder="WB-XXXX-XXXX-XXXX"
                      rows={7}
                      spellCheck={false}
                      className="w-full flex-1 min-h-[200px] resize-y rounded-lg border border-[#BEF264]/20 bg-black/35 px-4 py-3.5 font-mono text-base sm:text-lg text-[#BEF264] placeholder:text-neutral-600 focus:border-[#BEF264] focus:outline-none focus:ring-1 focus:ring-[#BEF264]"
                    />
                  )}
                </div>

                {/* Column 2: Message */}
                <div className="lg:col-span-6 flex flex-col rounded-xl border border-[#BEF264]/25 bg-black/40 backdrop-blur-md p-5 sm:p-6">
                  <div className="mb-3 flex items-center justify-between gap-4">
                    <label
                      htmlFor="recipient-message-input"
                      className="text-sm font-semibold text-white"
                    >
                      Message
                    </label>
                    <span className="font-mono text-xs tabular-nums text-neutral-400">
                      {messageInput.length} chars
                    </span>
                  </div>

                  <textarea
                    id="recipient-message-input"
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder="Write your message or instructions for the recipient..."
                    rows={7}
                    className="w-full flex-1 min-h-[200px] resize-y rounded-lg border border-[#BEF264]/20 bg-black/35 px-4 py-3.5 text-base leading-relaxed text-neutral-100 placeholder:text-neutral-600 focus:border-[#BEF264] focus:outline-none focus:ring-1 focus:ring-[#BEF264]"
                  />
                </div>

                {/* Actions Row */}
                <div className="lg:col-span-12 flex flex-wrap items-center justify-between gap-4">
                  <div className="min-h-[20px]">
                    {composeError ? (
                      <p role="alert" className="text-sm font-medium text-amber-300">
                        {composeError}
                      </p>
                    ) : (
                      <p className="text-xs sm:text-sm text-neutral-400">
                        Recipients receive a locked view and cannot modify your code or message.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {(codeInput || messageInput || generatedShareUrl) && (
                      <button
                        type="button"
                        onClick={handleClearCompose}
                        className="rounded-lg border border-[#BEF264]/25 bg-black/40 backdrop-blur-md px-4 py-2.5 text-sm font-medium text-neutral-300 hover:border-[#BEF264]/60 hover:text-[#BEF264] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BEF264]"
                      >
                        Clear
                      </button>
                    )}

                    <button
                      type="submit"
                      className="rounded-lg bg-[#BEF264] px-6 py-2.5 text-sm font-semibold text-black hover:bg-[#d2f88c] active:scale-[0.99] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BEF264] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                    >
                      Send
                    </button>
                  </div>
                </div>
              </form>

              {/* Share Link Result Box */}
              {generatedShareUrl && (
                <div
                  aria-live="polite"
                  className="grid grid-cols-1 gap-6 rounded-xl border border-[#BEF264]/40 bg-black/45 backdrop-blur-md p-5 sm:p-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <h2 className="text-base sm:text-lg font-semibold text-white">
                        Share Link Ready
                      </h2>
                      <p className="text-xs sm:text-sm text-neutral-300 mt-1">
                        Send this link to your recipient. Their view is strictly read-only.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(generatedShareUrl, 'link')}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#BEF264] px-4 py-2 text-sm font-semibold text-black hover:bg-[#d2f88c] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BEF264]"
                      >
                        <Copy className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {copiedTarget === 'link' ? 'Copied Link' : 'Copy Share Link'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={handleOpenRecipientPreview}
                        className="rounded-lg border border-[#BEF264]/40 bg-black/40 px-4 py-2 text-sm font-medium text-[#BEF264] hover:bg-[#BEF264]/10 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BEF264]"
                      >
                        Open Recipient View
                      </button>
                    </div>
                  </div>

                  <div
                    {...blockDirectCopyProps}
                    className="no-copy-surface rounded-lg border border-[#BEF264]/20 bg-black/35 px-4 py-3 font-mono text-xs sm:text-sm text-[#BEF264] break-all"
                  >
                    {generatedShareUrl}
                  </div>

                  <div className="border-t border-[#BEF264]/15 pt-4">
                    <p className="text-xs font-semibold text-[#BEF264] mb-1.5">
                      Important Access Notice
                    </p>
                    <p className="text-xs sm:text-sm leading-relaxed text-neutral-300">
                      {PERMANENT_ACCESS_NOTICE}
                    </p>
                  </div>
                </div>
              )}
            </section>
          ) : (
            /* Option 2: Recipient View (Strictly Read-Only, No Text Selection / Context Menu Copy) */
            <section
              aria-labelledby="recipient-heading"
              className="grid grid-cols-1 gap-8"
            >
              {receivedPayload ? (
                <div
                  {...blockDirectCopyProps}
                  className="no-copy-surface grid grid-cols-1 gap-8"
                >
                  {/* Header & Read-Only Metadata */}
                  <div className="grid grid-cols-1 gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#BEF264]">
                      <span>Read-only access dispatch</span>
                      {formattedSentTime && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums text-neutral-400">
                            Sent {formattedSentTime}
                          </span>
                        </>
                      )}
                    </div>
                    <h1
                      id="recipient-heading"
                      className="text-2xl sm:text-3xl font-semibold tracking-tight text-white [text-wrap:balance]"
                    >
                      Your Workbench Access Details
                    </h1>
                  </div>

                  {/* Two-Column Immutable Display Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                    {/* Column 1: Non-editable, non-selectable Access Code */}
                    <div className="lg:col-span-6 flex flex-col rounded-xl border border-[#BEF264]/30 bg-black/40 backdrop-blur-md p-5 sm:p-6">
                      <div className="mb-4 flex items-center justify-between gap-4">
                        <span className="text-sm font-semibold text-[#BEF264]">
                          Workbench Access Code
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(receivedPayload.code, 'code')}
                          disabled={!receivedPayload.code}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#BEF264]/40 bg-[#BEF264]/15 px-3 py-1.5 text-xs font-medium text-[#BEF264] hover:bg-[#BEF264] hover:text-black disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BEF264]"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {copiedTarget === 'code' ? 'Copied' : 'Copy Code'}
                          </span>
                        </button>
                      </div>

                      <div className="flex-1 rounded-lg border border-[#BEF264]/20 bg-black/35 p-4 sm:p-5">
                        {receivedPayload.code ? (
                          <pre className="font-mono text-base sm:text-lg text-[#BEF264] whitespace-pre-wrap break-all leading-relaxed">
                            {receivedPayload.code}
                          </pre>
                        ) : (
                          <p className="font-mono text-sm text-neutral-500">
                            No access code included.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Column 2: Non-editable, non-selectable Message */}
                    <div className="lg:col-span-6 flex flex-col rounded-xl border border-[#BEF264]/25 bg-black/40 backdrop-blur-md p-5 sm:p-6">
                      <div className="mb-4 flex items-center justify-between gap-4">
                        <span className="text-sm font-semibold text-white">
                          Message
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(receivedPayload.message, 'message')
                          }
                          disabled={!receivedPayload.message}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#BEF264]/25 bg-black/40 px-3 py-1.5 text-xs font-medium text-neutral-300 hover:border-[#BEF264]/60 hover:text-[#BEF264] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BEF264]"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {copiedTarget === 'message' ? 'Copied' : 'Copy Message'}
                          </span>
                        </button>
                      </div>

                      <div className="flex-1 rounded-lg border border-[#BEF264]/15 bg-black/35 p-4 sm:p-5">
                        {receivedPayload.message ? (
                          <p className="text-base leading-relaxed text-neutral-100 whitespace-pre-wrap break-words">
                            {receivedPayload.message}
                          </p>
                        ) : (
                          <p className="text-sm text-neutral-500">
                            No message included.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Permanent Notice Section Directly Below Both Code and Message */}
                  <aside
                    aria-label="Workbench Access Code Policy Notice"
                    className="rounded-xl border border-[#BEF264]/25 bg-black/40 backdrop-blur-md p-5 sm:p-6"
                  >
                    <h2 className="text-sm font-semibold text-[#BEF264] mb-2">
                      Important Access Notice
                    </h2>
                    <p className="text-sm leading-relaxed text-neutral-300">
                      {PERMANENT_ACCESS_NOTICE}
                    </p>
                  </aside>
                </div>
              ) : (
                /* Empty or Invalid Recipient View */
                <div className="grid grid-cols-1 gap-8">
                  <div className="grid grid-cols-1 gap-6 rounded-xl border border-[#BEF264]/25 bg-black/40 backdrop-blur-md p-6 sm:p-8 max-w-2xl">
                    <div className="grid grid-cols-1 gap-2">
                      <h1
                        id="recipient-heading"
                        className="text-2xl font-semibold tracking-tight text-white"
                      >
                        {invalidShareLink
                          ? 'Invalid Share Link'
                          : 'Open a Shared Access Link'}
                      </h1>
                      <p className="text-sm sm:text-base text-neutral-300 leading-relaxed">
                        {invalidShareLink
                          ? 'This share link appears incomplete or invalid. Please request a valid Workbench share URL from your sender.'
                          : 'Paste a Workbench share link below to view the locked access code and message.'}
                      </p>
                    </div>

                    <form
                      onSubmit={handleLoadManualLink}
                      className="grid grid-cols-1 gap-4"
                    >
                      <label
                        htmlFor="manual-share-link"
                        className="text-sm font-medium text-[#BEF264]"
                      >
                        Share Link or Token
                      </label>
                      <div className="flex flex-col sm:flex-row gap-3">
                        <input
                          id="manual-share-link"
                          type="text"
                          value={manualLinkInput}
                          onChange={(e) => setManualLinkInput(e.target.value)}
                          placeholder="https://.../#share=..."
                          className="flex-1 rounded-lg border border-[#BEF264]/25 bg-black/35 px-4 py-2.5 font-mono text-sm text-[#BEF264] placeholder:text-neutral-600 focus:border-[#BEF264] focus:outline-none focus:ring-1 focus:ring-[#BEF264]"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-[#BEF264] px-5 py-2.5 text-sm font-semibold text-black hover:bg-[#d2f88c] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BEF264]"
                        >
                          Open Link
                        </button>
                      </div>
                      {manualLinkError && (
                        <p role="alert" className="text-sm text-amber-300">
                          {manualLinkError}
                        </p>
                      )}
                    </form>
                  </div>

                  {/* Permanent Notice also visible below on the share page */}
                  <aside
                    aria-label="Workbench Access Code Policy Notice"
                    className="rounded-xl border border-[#BEF264]/25 bg-black/40 backdrop-blur-md p-5 sm:p-6"
                  >
                    <h2 className="text-sm font-semibold text-[#BEF264] mb-2">
                      Important Access Notice
                    </h2>
                    <p className="text-sm leading-relaxed text-neutral-300">
                      {PERMANENT_ACCESS_NOTICE}
                    </p>
                  </aside>
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
