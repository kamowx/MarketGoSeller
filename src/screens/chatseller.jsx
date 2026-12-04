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
  const [chatRecord, setChatRecord] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const isChatParticipant = (chat, userId) => {
    return (
      String(chat.userId) === String(userId) ||
      String(chat.mId) === String(userId)
    );
  };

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

        const currentUser = usersResponse.data.find(
          (item) => String(item.uid).replaceAll('"', "") === String(uid),
        );

        if (!currentUser) {
          alert("Пользователь не найден");
          navigate("/");
          return;
        }

        const seller = usersResponse.data.find(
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

        setProduct(currentProduct);
        setUser(currentUser);
        setChatRecord(existingChat);
        setMessages(
          existingChat && Array.isArray(existingChat.chat)
            ? existingChat.chat
            : [],
        );
      } catch (error) {
        console.log("Ошибка загрузки чата:", error);
        alert("Не удалось открыть чат");
        navigate(-1);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadChat();

    return () => {
      active = false;
    };
  }, [id, navigate]);

  // ОТПРАВКА СООБЩЕНИЯ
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

        const newMessage = {
          id: Date.now().toString(),
          senderId: verifiedUser.id,
          text: text,
          createdAt: new Date().toISOString(),
        };

        updatedMessages = [...oldMessages, newMessage];

        response = await axios.put(`${CHATS_URL}/${actualChat.id}`, {
          ...actualChat,
          userId: actualChat.userId,
          mId: actualChat.mId,
          productId: actualChat.productId,
          chat: updatedMessages,
        });
      } else {
        if (String(verifiedUser.id) === String(product.userId)) {
          alert("Продавец не может создать переписку самому себе");
          return;
        }

        const newMessage = {
          id: Date.now().toString(),
          senderId: verifiedUser.id,
          text: text,
          createdAt: new Date().toISOString(),
        };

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

  // ВРЕМЯ СООБЩЕНИЯ
  const formatTime = (value) => {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleTimeString("ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return <div className="chatseller-page">Загрузка чата...</div>;
  }

  if (!product || !user) {
    return <div className="chatseller-page">Не удалось загрузить чат</div>;
  }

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

        <div className="chatseller-header-info">
          <h1>Чат с продавцом</h1>
          <p>Обсуждение товара</p>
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
                <p>Напишите продавцу первое сообщение</p>
              </div>
            ) : (
              messages.map((item, index) => {
                const isMyMessage = String(item.senderId) === String(user.id);

                return (
                  <div
                    className={`chatseller-message ${
                      isMyMessage
                        ? "chatseller-message-user"
                        : "chatseller-message-seller"
                    }`}
                    key={item.id || index}
                  >
                    <p>{item.text}</p>
                    <span>{formatTime(item.createdAt)}</span>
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
