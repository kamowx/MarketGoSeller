import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

const USERS_URL = "https://6aedd445a677fe0fc14f8ae2.mockapi.io/users";
const PRODUCTS_URL = "https://6af02a41b9925b27ce173abb.mockapi.io/products";
const BUSINESS_URL = "https://6aedd445a677fe0fc14f8ae2.mockapi.io/buisness";
const CHATS_URL = "https://6b09a6496a4ecd58b007c788.mockapi.io/chats";

function Chatmenu() {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [chats, setChats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);

  // ПОЛУЧЕНИЕ СВОИХ ЧАТОВ
  useEffect(() => {
    let active = true;

    const getChats = async () => {
      try {
        const uid = localStorage.getItem("uid")?.replaceAll('"', "");

        if (!uid) {
          navigate("/");
          return;
        }

        const [
          usersResponse,
          productsResponse,
          businessResponse,
          chatsResponse,
        ] = await Promise.all([
          axios.get(USERS_URL),
          axios.get(PRODUCTS_URL),
          axios.get(BUSINESS_URL),
          axios.get(CHATS_URL),
        ]);

        if (!active) return;

        const currentUser = usersResponse.data.find(
          (item) => String(item.uid).replaceAll('"', "") === String(uid),
        );

        if (!currentUser) {
          alert("Пользователь не найден");
          navigate("/");
          return;
        }

        const myChats = chatsResponse.data.filter(
          (chat) =>
            String(chat.userId) === String(currentUser.id) ||
            String(chat.mId) === String(currentUser.id),
        );

        const preparedChats = myChats.map((chat) => {
          const isSeller = String(chat.mId) === String(currentUser.id);

          // Собеседник
          const otherUserId = isSeller ? chat.userId : chat.mId;

          const otherUser = usersResponse.data.find(
            (item) => String(item.id) === String(otherUserId),
          );

          // Товар переписки
          const product = productsResponse.data.find(
            (item) => String(item.id) === String(chat.productId),
          );

          // Магазин продавца
          const business = businessResponse.data.find(
            (item) => String(item.userId) === String(chat.mId),
          );

          // Последнее сообщение
          const messages = Array.isArray(chat.chat) ? chat.chat : [];
          const lastMessage = messages[messages.length - 1];

          // Имя и фото собеседника
          let name;
          let avatar;

          if (isSeller) {
            name =
              otherUser?.firstname ||
              otherUser?.firstName ||
              otherUser?.name ||
              chat.firstname ||
              "Покупатель";

            avatar = otherUser?.avatar || "";
          } else {
            name =
              business?.name ||
              otherUser?.firstname ||
              otherUser?.firstName ||
              otherUser?.name ||
              "Магазин";

            avatar = business?.avatar || "";
          }

          return {
            id: chat.id,
            productId: chat.productId,
            name,
            avatar,
            productName: product?.name || "Товар",
            message: lastMessage?.text || "Нет сообщений",
            time: lastMessage?.createdAt || chat.createdAt,
            isSeller,
          };
        });

        preparedChats.sort((a, b) => {
          const dateA = new Date(a.time || 0).getTime();
          const dateB = new Date(b.time || 0).getTime();

          return dateB - dateA;
        });

        if (active) {
          setChats(preparedChats);
        }
      } catch (error) {
        console.log("Ошибка получения чатов:", error);
        alert("Не удалось загрузить переписки");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    getChats();

    return () => {
      active = false;
    };
  }, [navigate]);

  // УДАЛЕНИЕ ЧАТА
  const deleteChat = async (event, chatId) => {
    event.stopPropagation();

    const confirmed = window.confirm(
      "Вы действительно хотите удалить эту переписку?",
    );

    if (!confirmed) return;

    try {
      setDeletingId(chatId);

      const uid = localStorage.getItem("uid")?.replaceAll('"', "");

      if (!uid) {
        navigate("/");
        return;
      }

      const usersResponse = await axios.get(USERS_URL);

      const currentUser = usersResponse.data.find(
        (item) => String(item.uid).replaceAll('"', "") === String(uid),
      );

      if (!currentUser) {
        alert("Пользователь не найден");
        navigate("/");
        return;
      }

      const chatResponse = await axios.get(`${CHATS_URL}/${chatId}`);
      const chat = chatResponse.data;

      const isParticipant =
        String(chat.userId) === String(currentUser.id) ||
        String(chat.mId) === String(currentUser.id);

      if (!isParticipant) {
        alert("У вас нет доступа к этой переписке");
        return;
      }

      // Удаляем чат
      await axios.delete(`${CHATS_URL}/${chatId}`);

      // Убираем чат
      setChats((prevChats) =>
        prevChats.filter((item) => String(item.id) !== String(chatId)),
      );
    } catch (error) {
      console.log("Ошибка удаления чата:", error);
      alert("Не удалось удалить переписку");
    } finally {
      setDeletingId(null);
    }
  };

  // ПОИСК
  const filteredChats = chats.filter((chat) => {
    const value = search.toLowerCase();

    return (
      chat.name.toLowerCase().includes(value) ||
      chat.productName.toLowerCase().includes(value) ||
      chat.message.toLowerCase().includes(value)
    );
  });

  // ФОРМАТ ВРЕМЕНИ
  const formatTime = (value) => {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    const today = new Date();

    if (date.toDateString() === today.toDateString()) {
      return date.toLocaleTimeString("ru-RU", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }

    return date.toLocaleDateString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
    });
  };

  return (
    <div className="chatmenu-page">
      <header className="chatmenu-header">
        <button className="chatmenu-back" onClick={() => navigate(-1)}>
          <i className="fa-solid fa-arrow-left"></i>
        </button>

        <div>
          <h1>Сообщения</h1>
          <p>Ваши переписки</p>
        </div>
      </header>

      <main className="chatmenu-container">
        <div className="chatmenu-search">
          <i className="fa-solid fa-magnifying-glass"></i>

          <input
            type="text"
            placeholder="Поиск чатов..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="chatmenu-title">
          <h2>Все сообщения</h2>
          <span>{filteredChats.length} чатов</span>
        </div>

        <div className="chatmenu-list">
          {loading ? (
            <div className="chatmenu-empty">
              <i className="fa-solid fa-spinner fa-spin"></i>
              <h3>Загрузка переписок...</h3>
            </div>
          ) : filteredChats.length === 0 ? (
            <div className="chatmenu-empty">
              <i className="fa-regular fa-comments"></i>

              <h3>{search ? "Чаты не найдены" : "Пока нет переписок"}</h3>

              <p>
                {search
                  ? "Попробуйте изменить поисковый запрос"
                  : "Когда вы начнёте общаться, переписки появятся здесь"}
              </p>
            </div>
          ) : (
            filteredChats.map((chat) => (
              <div
                className="chatmenu-item"
                key={chat.id}
                onClick={() =>
                  navigate(`/chatseller/${chat.productId}?chatId=${chat.id}`)
                }
              >
                <div className="chatmenu-avatar">
                  {chat.avatar ? (
                    <img src={chat.avatar} alt={chat.name} />
                  ) : (
                    <i className="fa-solid fa-user"></i>
                  )}
                </div>

                <div className="chatmenu-info">
                  <div className="chatmenu-name">
                    <h3>{chat.name}</h3>
                    <span>{formatTime(chat.time)}</span>
                  </div>

                  <div className="chatmenu-last-message">
                    <p>{chat.message}</p>
                  </div>

                  <span className="chatmenu-product-name">
                    Товар: {chat.productName}
                  </span>
                </div>

                <button
                  type="button"
                  className="chatmenu-delete"
                  title="Удалить чат"
                  aria-label="Удалить чат"
                  disabled={deletingId === chat.id}
                  onClick={(event) => deleteChat(event, chat.id)}
                >
                  {deletingId === chat.id ? (
                    <i className="fa-solid fa-spinner fa-spin"></i>
                  ) : (
                    <i className="fa-regular fa-trash-can"></i>
                  )}
                </button>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}

export default Chatmenu;
