import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";

const USERS_URL = "https://6aedd445a677fe0fc14f8ae2.mockapi.io/users";
const PRODUCTS_URL = "https://6af02a41b9925b27ce173abb.mockapi.io/products";
const CHATS_URL = "https://6b09a6496a4ecd58b007c788.mockapi.io/chats";

function ChatSeller() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [product, setProduct] = useState(null);
  const [user, setUser] = useState(null);
  const [counterpart, setCounterpart] = useState(null);
  const [chatRecord, setChatRecord] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState("");
  const [messageActionLoading, setMessageActionLoading] = useState(false);

  const isChatParticipant = (chat, userId) =>
    String(chat.userId) === String(userId) ||
    String(chat.mId) === String(userId);

  useEffect(() => {
    let active = true;

    const loadChat = async () => {
      try {
        const uid = localStorage.getItem("uid")?.replaceAll('"', "");

        if (!uid) {
          navigate("/");
          return;
        }

        const [productResponse, usersResponse, chatsResponse] =
          await Promise.all([
            axios.get(`${PRODUCTS_URL}/${id}`),
            axios.get(USERS_URL),
            axios.get(CHATS_URL),
          ]);

        if (!active) return;

        const currentProduct = productResponse.data;
        const users = usersResponse.data;

        const currentUser = users.find(
          (item) => String(item.uid).replaceAll('"', "") === String(uid),
        );

        if (!currentUser) {
          alert("Пользователь не найден");
          navigate("/");
          return;
        }

        const seller = users.find(
          (item) => String(item.id) === String(currentProduct.userId),
        );

        if (!seller) {
          alert("Продавец не найден");
          navigate(-1);
          return;
        }

        const allChats = chatsResponse.data;
        let existingChat = null;

        if (String(currentUser.id) !== String(currentProduct.userId)) {
          existingChat = allChats.find(
            (chat) =>
              String(chat.productId) === String(currentProduct.id) &&
              String(chat.userId) === String(currentUser.id) &&
              String(chat.mId) === String(currentProduct.userId),
          );
        } else {
          const sellerChats = allChats.filter(
            (chat) =>
              String(chat.productId) === String(currentProduct.id) &&
              String(chat.mId) === String(currentUser.id) &&
              isChatParticipant(chat, currentUser.id),
          );

          if (sellerChats.length > 1) {
            alert(
              "У этого товара несколько переписок. Откройте нужный чат из списка сообщений.",
            );
            navigate(-1);
            return;
          }

          existingChat = sellerChats[0] || null;

          if (!existingChat) {
            alert("Переписка ещё не создана покупателем");
            navigate(-1);
            return;
          }
        }

        if (existingChat) {
          if (!isChatParticipant(existingChat, currentUser.id)) {
            alert("У вас нет доступа к этой переписке");
            navigate(-1);
            return;
          }

          if (String(existingChat.productId) !== String(currentProduct.id)) {
            alert("Неверная переписка");
            navigate(-1);
            return;
          }
        }

        const otherUserId =
          String(currentUser.id) === String(currentProduct.userId)
            ? existingChat?.userId
            : currentProduct.userId;

        const otherUser = users.find(
          (item) => String(item.id) === String(otherUserId),
        );

        let loadedMessages =
          existingChat && Array.isArray(existingChat.chat)
            ? existingChat.chat
            : [];

        // При открытии чата входящие сообщения отмечаются просмотренными.
        if (existingChat) {
          let changed = false;

          loadedMessages = loadedMessages.map((item) => {
            const isIncoming = String(item.senderId) !== String(currentUser.id);

            if (isIncoming && item.read !== true) {
              changed = true;
              return { ...item, read: true };
            }

            return item;
          });

          if (changed) {
            const updatedChat = await axios.put(
              `${CHATS_URL}/${existingChat.id}`,
              {
                ...existingChat,
                chat: loadedMessages,
              },
            );

            existingChat = updatedChat.data;
            loadedMessages = Array.isArray(updatedChat.data.chat)
              ? updatedChat.data.chat
              : loadedMessages;
          }
        }

        if (!active) return;

        setProduct(currentProduct);
        setUser(currentUser);
        setCounterpart(otherUser || seller);
        setChatRecord(existingChat);
        setMessages(loadedMessages);
      } catch (error) {
        console.log("Ошибка загрузки чата:", error);
        alert("Не удалось открыть чат");
        navigate(-1);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadChat();

    return () => {
      active = false;
    };
  }, [id, navigate]);

  const startEditMessage = (item) => {
    if (String(item.senderId) !== String(user?.id)) return;
    if (item.deleted) return;

    setEditingId(String(item.id));
    setEditText(item.text || "");
  };

  const cancelEditMessage = () => {
    setEditingId(null);
    setEditText("");
  };

  const updateMessage = async (messageId) => {
    const text = editText.trim();

    if (!text || !chatRecord || messageActionLoading) return;

    try {
      setMessageActionLoading(true);

      const uid = localStorage.getItem("uid")?.replaceAll('"', "");

      if (!uid || String(user.uid).replaceAll('"', "") !== String(uid)) {
        alert("Вы не авторизованы");
        navigate("/");
        return;
      }

      const usersResponse = await axios.get(USERS_URL);

      const verifiedUser = usersResponse.data.find(
        (item) =>
          String(item.uid).replaceAll('"', "") === String(uid) &&
          String(item.id) === String(user.id),
      );

      if (!verifiedUser) {
        alert("Пользователь не подтверждён");
        navigate("/");
        return;
      }

      const response = await axios.get(`${CHATS_URL}/${chatRecord.id}`);
      const actualChat = response.data;

      if (
        !isChatParticipant(actualChat, verifiedUser.id) ||
        String(actualChat.productId) !== String(product.id)
      ) {
        alert("У вас нет доступа к этой переписке");
        navigate(-1);
        return;
      }

      if (
        String(actualChat.userId) !== String(chatRecord.userId) ||
        String(actualChat.mId) !== String(chatRecord.mId)
      ) {
        alert("Данные участников переписки изменились");
        navigate(-1);
        return;
      }

      const updatedMessages = (actualChat.chat || []).map((item) => {
        if (
          String(item.id) === String(messageId) &&
          String(item.senderId) === String(verifiedUser.id) &&
          !item.deleted
        ) {
          return {
            ...item,
            text,
            edited: true,
            editedAt: new Date().toISOString(),
          };
        }

        return item;
      });

      const updatedChat = await axios.put(`${CHATS_URL}/${actualChat.id}`, {
        ...actualChat,
        chat: updatedMessages,
      });

      setChatRecord(updatedChat.data);
      setMessages(updatedChat.data.chat || updatedMessages);
      cancelEditMessage();
    } catch (error) {
      console.log("Ошибка редактирования сообщения:", error);
      alert("Не удалось изменить сообщение");
    } finally {
      setMessageActionLoading(false);
    }
  };

  const deleteMessage = async (messageId) => {
    if (!chatRecord || messageActionLoading) return;

    if (!window.confirm("Удалить это сообщение?")) return;

    try {
      setMessageActionLoading(true);

      const uid = localStorage.getItem("uid")?.replaceAll('"', "");

      if (!uid || String(user.uid).replaceAll('"', "") !== String(uid)) {
        alert("Вы не авторизованы");
        navigate("/");
        return;
      }

      const usersResponse = await axios.get(USERS_URL);

      const verifiedUser = usersResponse.data.find(
        (item) =>
          String(item.uid).replaceAll('"', "") === String(uid) &&
          String(item.id) === String(user.id),
      );

      if (!verifiedUser) {
        alert("Пользователь не подтверждён");
        navigate("/");
        return;
      }

      const response = await axios.get(`${CHATS_URL}/${chatRecord.id}`);
      const actualChat = response.data;

      if (
        !isChatParticipant(actualChat, verifiedUser.id) ||
        String(actualChat.productId) !== String(product.id)
      ) {
        alert("У вас нет доступа к этой переписке");
        navigate(-1);
        return;
      }

      if (
        String(actualChat.userId) !== String(chatRecord.userId) ||
        String(actualChat.mId) !== String(chatRecord.mId)
      ) {
        alert("Данные участников переписки изменились");
        navigate(-1);
        return;
      }

      const updatedMessages = (actualChat.chat || []).map((item) => {
        if (
          String(item.id) === String(messageId) &&
          String(item.senderId) === String(verifiedUser.id) &&
          !item.deleted
        ) {
          return {
            ...item,
            text: "Сообщение удалено",
            deleted: true,
            deletedAt: new Date().toISOString(),
          };
        }

        return item;
      });

      const updatedChat = await axios.put(`${CHATS_URL}/${actualChat.id}`, {
        ...actualChat,
        chat: updatedMessages,
      });

      setChatRecord(updatedChat.data);
      setMessages(updatedChat.data.chat || updatedMessages);

      if (String(editingId) === String(messageId)) {
        cancelEditMessage();
      }
    } catch (error) {
      console.log("Ошибка удаления сообщения:", error);
      alert("Не удалось удалить сообщение");
    } finally {
      setMessageActionLoading(false);
    }
  };

  const sendMessage = async () => {
    const text = message.trim();

    if (!text || !product || !user || sending) return;

    try {
      setSending(true);

      const uid = localStorage.getItem("uid")?.replaceAll('"', "");

      if (!uid || String(user.uid).replaceAll('"', "") !== String(uid)) {
        alert("Вы не авторизованы");
        navigate("/");
        return;
      }

      const usersResponse = await axios.get(USERS_URL);

      const verifiedUser = usersResponse.data.find(
        (item) =>
          String(item.uid).replaceAll('"', "") === String(uid) &&
          String(item.id) === String(user.id),
      );

      if (!verifiedUser) {
        alert("Пользователь не подтверждён");
        navigate("/");
        return;
      }

      let updatedMessages = [];
      let response;

      const newMessage = {
        id: Date.now().toString(),
        senderId: verifiedUser.id,
        text,
        createdAt: new Date().toISOString(),
        read: false,
      };

      if (chatRecord) {
        const chatResponse = await axios.get(`${CHATS_URL}/${chatRecord.id}`);

        const actualChat = chatResponse.data;

        if (!isChatParticipant(actualChat, verifiedUser.id)) {
          alert("У вас нет доступа к этой переписке");
          navigate(-1);
          return;
        }

        if (String(actualChat.productId) !== String(product.id)) {
          alert("Эта переписка относится к другому товару");
          navigate(-1);
          return;
        }

        if (
          String(actualChat.userId) !== String(chatRecord.userId) ||
          String(actualChat.mId) !== String(chatRecord.mId)
        ) {
          alert("Данные участников переписки изменились");
          navigate(-1);
          return;
        }

        const oldMessages = Array.isArray(actualChat.chat)
          ? actualChat.chat
          : [];

        updatedMessages = [...oldMessages, newMessage];

        response = await axios.put(`${CHATS_URL}/${actualChat.id}`, {
          ...actualChat,
          chat: updatedMessages,
        });
      } else {
        if (String(verifiedUser.id) === String(product.userId)) {
          alert("Продавец не может создать переписку самому себе");
          return;
        }

        updatedMessages = [newMessage];

        response = await axios.post(CHATS_URL, {
          firstname:
            verifiedUser.firstname ||
            verifiedUser.firstName ||
            verifiedUser.name ||
            "Покупатель",
          numberphone: verifiedUser.numberphone || "",
          userId: verifiedUser.id,
          mId: product.userId,
          productId: product.id,
          chat: updatedMessages,
        });
      }

      setChatRecord(response.data);
      setMessages(
        Array.isArray(response.data.chat)
          ? response.data.chat
          : updatedMessages,
      );
      setMessage("");
    } catch (error) {
      console.log("Ошибка отправки сообщения:", error);
      alert("Не удалось отправить сообщение");
    } finally {
      setSending(false);
    }
  };

  const formatDateTime = (value) => {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getUserName = (person, fallback) =>
    person?.firstname || person?.firstName || person?.name || fallback;

  const getAvatar = (person) => person?.avatar || "";

  if (loading) {
    return <div className="chatseller-page">Загрузка чата...</div>;
  }

  if (!product || !user) {
    return <div className="chatseller-page">Не удалось загрузить чат</div>;
  }

  const isSeller = String(user.id) === String(product.userId);

  const counterpartName = getUserName(
    counterpart,
    isSeller ? "Покупатель" : "Продавец",
  );

  const counterpartAvatar = getAvatar(counterpart);

  return (
    <div className="chatseller-page">
      <header className="chatseller-header">
        <button
          className="chatseller-back"
          type="button"
          onClick={() => navigate(-1)}
        >
          <i className="fa-solid fa-arrow-left"></i>
        </button>

        <div className="chatseller-header-avatar">
          {counterpartAvatar ? (
            <img src={counterpartAvatar} alt={counterpartName} />
          ) : (
            <i className="fa-solid fa-user"></i>
          )}
        </div>

        <div className="chatseller-header-info">
          <h1>{counterpartName}</h1>
          <p>{isSeller ? "Покупатель" : "Продавец"}</p>
        </div>
      </header>

      <main className="chatseller-container">
        <section className="chatseller-product">
          <div className="chatseller-product-image">
            {product.avatar ? (
              <img src={product.avatar} alt={product.name} />
            ) : (
              <i className="fa-solid fa-image"></i>
            )}
          </div>

          <div className="chatseller-product-info">
            <span className="chatseller-product-label">Товар</span>
            <h2>{product.name}</h2>

            <strong>
              {Number(product.price || 0).toLocaleString("ru-RU")} сом
            </strong>

            <p>ID товара: {product.id}</p>
          </div>
        </section>

        <section className="chatseller-chat">
          <div className="chatseller-chat-heading">
            <h2>Переписка</h2>

            <span>
              {messages.length ? `${messages.length} сообщений` : "Новый чат"}
            </span>
          </div>

          <div className="chatseller-messages">
            {messages.length === 0 ? (
              <div className="chatseller-empty">
                <i className="fa-regular fa-comments"></i>
                <p>Напишите первое сообщение</p>
              </div>
            ) : (
              messages.map((item, index) => {
                const isMyMessage = String(item.senderId) === String(user.id);

                const sender = isMyMessage ? user : counterpart;

                const senderName = getUserName(
                  sender,
                  isMyMessage ? "Вы" : counterpartName,
                );

                const senderAvatar = getAvatar(sender);

                return (
                  <div
                    className={`chatseller-message-row ${
                      isMyMessage
                        ? "chatseller-message-row-user"
                        : "chatseller-message-row-seller"
                    }`}
                    key={item.id || index}
                  >
                    <div className="chatseller-message-avatar">
                      {senderAvatar ? (
                        <img src={senderAvatar} alt={senderName} />
                      ) : (
                        <i className="fa-solid fa-user"></i>
                      )}
                    </div>

                    <div
                      className={`chatseller-message ${
                        isMyMessage
                          ? "chatseller-message-user"
                          : "chatseller-message-seller"
                      }`}
                    >
                      {String(editingId) === String(item.id) ? (
                        <div className="chatseller-edit-form">
                          <textarea
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            rows={3}
                            autoFocus
                          />

                          <div className="chatseller-edit-actions">
                            <button
                              type="button"
                              onClick={() => updateMessage(item.id)}
                              disabled={
                                !editText.trim() || messageActionLoading
                              }
                            >
                              Сохранить
                            </button>

                            <button
                              type="button"
                              onClick={cancelEditMessage}
                              disabled={messageActionLoading}
                            >
                              Отмена
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p
                          className={
                            item.deleted ? "chatseller-deleted-text" : ""
                          }
                        >
                          {item.text}
                          {item.edited && !item.deleted && (
                            <span className="chatseller-edited-label">
                              {" "}
                              (изменено)
                            </span>
                          )}
                        </p>
                      )}

                      <div className="chatseller-message-meta">
                        <span>{formatDateTime(item.createdAt)}</span>

                        {isMyMessage && (
                          <span
                            className={`chatseller-read-status ${
                              item.read ? "is-read" : ""
                            }`}
                          >
                            {item.read ? "Просмотрено" : "Не прочитано"}
                          </span>
                        )}

                        {isMyMessage &&
                          !item.deleted &&
                          String(editingId) !== String(item.id) && (
                            <span className="chatseller-message-actions">
                              <button
                                type="button"
                                onClick={() => startEditMessage(item)}
                                disabled={messageActionLoading}
                              >
                                Изменить
                              </button>

                              <button
                                type="button"
                                onClick={() => deleteMessage(item.id)}
                                disabled={messageActionLoading}
                              >
                                Удалить
                              </button>
                            </span>
                          )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            className="chatseller-input-area"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >
            <input
              type="text"
              placeholder="Напишите сообщение..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={sending}
            />

            <button
              type="submit"
              aria-label="Отправить сообщение"
              disabled={!message.trim() || sending}
            >
              <i className="fa-solid fa-paper-plane"></i>
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}

export default ChatSeller;
