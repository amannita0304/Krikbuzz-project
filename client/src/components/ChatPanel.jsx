
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

const ChatPanel = ({ matchId, messages, setMessages, user }) => {
    const [text, setText] = useState("");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    // Load previous messages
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

            } catch (err) {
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

    // Send a message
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
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">

            {/* Header */}
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-bold text-gray-900">
                        Live Chat
                    </h2>
                    <p className="text-xs text-gray-500 mt-1">
                        Discuss the match with other fans
                    </p>
                </div>

                <span className="text-xs bg-green-50 text-green-700 px-3 py-1 rounded-full">
                    ● Match Discussion
                </span>
            </div>

            {/* Messages */}
            <div className="h-80 overflow-y-auto p-4 space-y-4 bg-gray-50">

                {loading ? (
                    <p className="text-center text-sm text-gray-500 py-10">
                        Loading messages...
                    </p>
                ) : messages.length === 0 ? (
                    <p className="text-center text-sm text-gray-500 py-10">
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
                                <span className="text-xs text-gray-500 mb-1">
                                    {message.name}
                                </span>

                                <div
                                    className={`max-w-[85%] rounded-xl px-4 py-2 ${
                                        isMine
                                            ? "bg-blue-600 text-white"
                                            : "bg-white border border-gray-200 text-gray-800"
                                    }`}
                                >
                                    <p className="text-sm break-words">
                                        {message.text}
                                    </p>
                                </div>

                                <span className="text-[10px] text-gray-400 mt-1">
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
                    <p className="text-sm text-red-600">
                        {error}
                    </p>
                </div>
            )}

            {/* Message Input */}
            <div className="p-4 border-t border-gray-100">

                {user ? (
                    <form
                        onSubmit={handleSend}
                        className="flex gap-2"
                    >
                        <input
                            type="text"
                            autoComplete="off"
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            placeholder="Share your thoughts..."
                            maxLength={300}
                            className="flex-1 min-w-0 bg-white text-gray-900 placeholder:text-gray-400 border border-gray-300 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 caret-blue-600"
                        />

                        <button
                            type="submit"
                            disabled={sending || !text.trim()}
                            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-5 rounded-xl text-sm font-semibold"
                        >
                            {sending ? "Sending..." : "Send"}
                        </button>
                    </form>
                ) : (
                    <p className="text-sm text-center text-gray-600">
                        <Link
                            to="/login"
                            className="text-blue-600 font-semibold"
                        >
                            Log in
                        </Link>
                        {" "}to join the discussion.
                    </p>
                )}

                <p className="text-xs text-gray-400 mt-2 text-right">
                    {text.length}/300 characters
                </p>
            </div>
        </div>
    );
};

export default ChatPanel;
