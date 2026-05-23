export default function ChatFilter({ chats, selected, onSelect }) {
  const countFor = (chatId) =>
    chats.find((c) => String(c.chatId) === chatId)?._count || 0;

  return (
    <div>
      <div
        className={`chat-item ${!selected ? "active" : ""}`}
        onClick={() => onSelect(null)}
      >
        <div className="chat-title">All Chats</div>
        <div className="chat-count">{chats.length} chats</div>
      </div>
      {chats.map((chat) => (
        <div
          key={chat.id}
          className={`chat-item ${String(chat.chatId) === selected ? "active" : ""}`}
          onClick={() => onSelect(String(chat.chatId))}
        >
          <div className="chat-title">{chat.title}</div>
          <div className="chat-count">ID: {chat.chatId}</div>
        </div>
      ))}
    </div>
  );
}
