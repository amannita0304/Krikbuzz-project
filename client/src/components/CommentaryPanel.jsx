
const CommentaryPanel = ({ commentaries = [] }) => {
    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
            <div className="flex items-center justify-between mb-4">
                <div>
                    <h2 className="text-lg font-bold text-gray-900">
                        AI Match Commentary
                    </h2>
                    <p className="text-sm text-gray-500">
                        Live insights powered by AI
                    </p>
                </div>

                <span className="flex items-center gap-2 text-xs font-medium text-green-600">
                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                    LIVE
                </span>
            </div>

            {commentaries.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                    <p className="font-medium">Waiting for commentary...</p>
                    <p className="text-sm mt-1">
                        AI commentary will appear after the next delivery.
                    </p>
                </div>
            ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                    {commentaries.map((item) => (
                        <div
                            key={item._id}
                            className="border-l-4 border-blue-500 pl-3 py-2"
                        >
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-xs font-semibold text-blue-600">
                                    {item.over + 1}.{item.ballNumber} OVER
                                </span>

                                <span className="text-xs text-gray-400">
                                    Innings {item.innings}
                                </span>
                            </div>

                            <p className="text-sm text-gray-800 leading-relaxed">
                                {item.text}
                            </p>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default CommentaryPanel;
