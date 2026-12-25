
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Send, MessageCircle } from "lucide-react";
import api from "../services/api";

const ChatPanel = ({ matchId, messages, setMessages, user }) => {
    const [text, setText] = useState("");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        const loadMessages = async () => {
            try {
                setLoading(true);

                const response = await api.get(
                    `/matches/${matchId}/chat`
                );

                if (!cancelled) {
                    const history = response.data.chats || [];

                    setMessages((previous) => {
                        const merged = new Map();

                        [...history, ...previous].forEach((message) => {
                            merged.set(message._id, message);
                        });

                        return [...merged.values()]
                            .sort(
                                (a, b) =>
                                    new Date(a.createdAt) -
                                    new Date(b.createdAt)
                            )
                            .slice(-100);
                    });
                }
            } catch {
                if (!cancelled) {
                    setError("Unable to load chat history.");
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        loadMessages();

        return () => {
            cancelled = true;
        };
    }, [matchId, setMessages]);

    const handleSend = async (e) => {
        e.preventDefault();

        const messageText = text.trim();

        if (!messageText || sending) return;

        try {
            setSending(true);
            setError("");

            const response = await api.post(
                `/matches/${matchId}/chat`,
                { text: messageText }
            );

            const newMessage = response.data.chat;

            if (newMessage?._id) {
                setMessages((previous) => {
                    if (
                        previous.some(
                            (message) => message._id === newMessage._id
                        )
                    ) {
                        return previous;
                    }

                    return [...previous, newMessage].slice(-100);
                });
            }

            setText("");
        } catch (err) {
            const status = err.response?.status;

            if (status === 422) {
                setError("Your message was rejected by chat moderation.");
            } else if (status === 429) {
                setError("Too many messages. Please wait 10 seconds.");
            } else if (status === 401) {
                setError("Please log in again to send messages.");
            } else {
                setError(
                    err.response?.data?.message ||
                    "Unable to send message. Try again."
                );
            }
        } finally {
            setSending(false);
        }
    };

    return (
        <section className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#131A29]">

            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-4 sm:px-5">
                <div>
                    <h2 className="text-sm font-semibold text-white">
                        Live Chat
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                        Discuss the match with other fans
                    </p>
                </div>

                <div className="flex items-center gap-2 text-xs text-emerald-400">
                    <MessageCircle size={14} />
                    Match Discussion
                </div>
            </div>

            {/* Messages */}
            <div className="h-[340px] space-y-4 overflow-y-auto bg-[#0F1725] p-4 sm:h-[400px] sm:p-5">

                {loading ? (
                    <p className="py-12 text-center text-sm text-slate-500">
                        Loading messages...
                    </p>
                ) : messages.length === 0 ? (
                    <p className="py-12 text-center text-sm text-slate-500">
                        No messages yet. Start the conversation!
                    </p>
                ) : (
                    messages.map((message) => {
                        const isMine =
                            message.userId?.toString() === user?.id ||
                            message.userId?._id === user?.id;

                        return (
                            <div
                                key={message._id}
                                className={`flex flex-col ${
                                    isMine ? "items-end" : "items-start"
                                }`}
                            >
                                <span className="mb-1 text-[11px] text-slate-500">
                                    {message.name}
                                </span>

                                <div
                                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${
                                        isMine
                                            ? "rounded-br-sm bg-emerald-500 text-slate-950"
                                            : "rounded-bl-sm border border-slate-700/80 bg-[#1A2537] text-slate-200"
                                    }`}
                                >
                                    <p className="break-words text-sm leading-5">
                                        {message.text}
                                    </p>
                                </div>

                                <span className="mt-1 text-[10px] text-slate-600">
                                    {new Date(
                                        message.createdAt
                                    ).toLocaleTimeString("en-IN", {
                                        hour: "2-digit",
                                        minute: "2-digit"
                                    })}
                                </span>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Error */}
            {error && (
                <div className="px-4 pt-3">
                    <p className="text-xs text-red-400">
                        {error}
                    </p>
                </div>
            )}

            {/* Input */}
            <div className="border-t border-slate-800/80 p-4">
                {user ? (
                    <form
                        onSubmit={handleSend}
                        className="flex min-w-0 gap-2"
                    >
                        <input
                            type="text"
                            autoComplete="off"
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            placeholder="Share your thoughts..."
                            maxLength={300}
                            className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-[#0F1725] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-emerald-500/70 focus:ring-1 focus:ring-emerald-500/30"
                        />

                        <button
                            type="submit"
                            disabled={sending || !text.trim()}
                            className="flex shrink-0 items-center gap-2 rounded-xl bg-emerald-500 px-3.5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <Send size={15} />
                            <span className="hidden sm:inline">
                                {sending ? "Sending..." : "Send"}
                            </span>
                        </button>
                    </form>
                ) : (
                    <p className="text-center text-sm text-slate-400">
                        <Link
                            to="/login"
                            className="font-semibold text-emerald-400 hover:text-emerald-300"
                        >
                            Log in
                        </Link>
                        {" "}to join the discussion.
                    </p>
                )}

                <p className="mt-2 text-right text-[10px] text-slate-600">
                    {text.length}/300 characters
                </p>
            </div>
        </section>
    );
};

export default ChatPanel;
