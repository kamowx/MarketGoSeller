import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import SellerBottomnav from "../components/SellerBottomnav";

const USERS_URL = "https://6aedd445a677fe0fc14f8ae2.mockapi.io/users";
const BUSINESS_URL = "https://6aedd445a677fe0fc14f8ae2.mockapi.io/buisness";

function Subsusers() {
  const navigate = useNavigate();

  const [namePromo, setNamePromo] = useState("");
  const [salePromo, setSalePromo] = useState("");

  const [subscribers, setSubscribers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [business, setBusiness] = useState(null);

  const [publicationPhoto, setPublicationPhoto] = useState("");
  const [publicationText, setPublicationText] = useState("");
  const [savingPublication, setSavingPublication] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const getSubscribers = async () => {
      const uid = String(localStorage.getItem("uid") || "").replaceAll('"', "");

      if (!uid) {
        navigate("/sellersignin", { replace: true });
        return;
      }

      try {
        const [usersResponse, businessResponse] = await Promise.all([
          axios.get(USERS_URL),
          axios.get(BUSINESS_URL),
        ]);

        const currentUser = usersResponse.data.find(
          (item) => String(item.uid) === uid,
        );

        if (!currentUser || currentUser.role !== "seller") {
          navigate("/sellersignin", { replace: true });
          return;
        }

        const currentBusiness = businessResponse.data.find(
          (item) => String(item.userId) === String(currentUser.id),
        );

        if (!currentBusiness) {
          if (!cancelled) {
            setBusiness(null);
            setSubscribers([]);
          }
          return;
        }

        const storeSubscribers = usersResponse.data.filter((item) => {
          const subscriptions = Array.isArray(item.subscriptions)
            ? item.subscriptions.map(String)
            : [];

          return (
            subscriptions.includes(String(currentBusiness.id)) &&
            String(item.id) !== String(currentUser.id)
          );
        });

        if (!cancelled) {
          setBusiness(currentBusiness);
          setPublicationPhoto(currentBusiness.publicationphoto || "");
          setPublicationText(currentBusiness.publicationtext || "");
          setNamePromo(currentBusiness.namepromo || "");
          setSalePromo(currentBusiness.salepromo || "");
          setSubscribers(storeSubscribers);
        }
      } catch (error) {
        console.error("Ошибка загрузки подписчиков:", error);
        if (!cancelled) {
          alert("Не удалось загрузить подписчиков. Попробуйте снова.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    getSubscribers();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const savePublication = async () => {
    if (!business || savingPublication) return;

    const sale = Number(salePromo);

    if (
      salePromo !== "" &&
      (!Number.isFinite(sale) || sale < 1 || sale > 100)
    ) {
      alert("Скидка должна быть от 1 до 100 процентов");
      return;
    }

    try {
      setSavingPublication(true);

      const response = await axios.put(`${BUSINESS_URL}/${business.id}`, {
        ...business,
        publicationphoto: publicationPhoto.trim(),
        publicationtext: publicationText.trim(),
        namepromo: namePromo.trim(),
        salepromo: salePromo === "" ? "" : String(sale),
      });

      setBusiness(response.data);
      alert("Публикация и промокод сохранены!");
    } catch (error) {
      console.error("Ошибка сохранения:", error);
      alert("Ошибка сохранения");
    } finally {
      setSavingPublication(false);
    }
  };

  const filteredSubscribers = subscribers.filter((user) => {
    const fullName =
      `${user.firstname || ""} ${user.lastname || ""}`.toLowerCase();

    return (
      fullName.includes(search.toLowerCase()) ||
      String(user.city || "")
        .toLowerCase()
        .includes(search.toLowerCase()) ||
      String(user.numberphone || "").includes(search)
    );
  });

  return (
    <div className="subsusers-page">
      <main className="subsusers-container">
        <button className="subsusers-back" onClick={() => navigate(-1)}>
          <i className="fa-solid fa-arrow-left"></i> Назад
        </button>

        {!loading && business && (
          <div className="publication-editor">
            <h2>
              <i className="fa-solid fa-bullhorn"></i> Публикация магазина
            </h2>

            <p className="publication-editor-description">
              Добавьте фото и текст акции для своего магазина.
            </p>

            <div className="publication-field">
              <label>Фото фона публикации</label>
              <input
                type="url"
                placeholder="Ссылка на фото"
                value={publicationPhoto}
                onChange={(e) => setPublicationPhoto(e.target.value)}
              />
            </div>

            <div className="publication-field">
              <label>Текст публикации</label>
              <textarea
                placeholder="Например: Скидка 20% на все товары!"
                maxLength={300}
                value={publicationText}
                onChange={(e) => setPublicationText(e.target.value)}
              />
              <p style={{ textAlign: "right", color: "#888", fontSize: 12 }}>
                {publicationText.length}/300
              </p>
            </div>

            {(publicationPhoto || publicationText) && (
              <div
                className="publication-preview"
                style={{
                  backgroundImage: publicationPhoto
                    ? `url("${publicationPhoto.replace(/"/g, "%22")}")`
                    : "none",
                }}
              >
                <div className="publication-preview-text">
                  {publicationText || "Текст публикации"}
                </div>
              </div>
            )}
            <div className="publication-field">
              <label>Название промокода</label>
              <input
                type="text"
                placeholder="Например: MARKET20"
                maxLength={30}
                value={namePromo}
                onChange={(e) => setNamePromo(e.target.value.toUpperCase())}
              />
            </div>

            <div className="publication-field">
              <label>Размер скидки (%)</label>
              <input
                type="number"
                placeholder="Например: 20"
                min="1"
                max="100"
                value={salePromo}
                onChange={(e) => setSalePromo(e.target.value)}
              />
            </div>

            <button
              className="publication-save"
              onClick={savePublication}
              disabled={savingPublication}
            >
              {savingPublication ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin"></i> Сохранение...
                </>
              ) : (
                <>
                  <i className="fa-solid fa-floppy-disk"></i> Сохранить
                  публикацию
                </>
              )}
            </button>
          </div>
        )}

        <div className="subsusers-heading">
          <p>КАБИНЕТ ПРОДАВЦА</p>
          <h1>Подписчики</h1>
          <span>
            {business
              ? `Покупатели, подписанные на магазин ${business.name || ""}`
              : "Подписчики твоего магазина"}
          </span>
        </div>

        <div className="subsusers-stats">
          <div>
            <p>Всего подписчиков</p>
            <strong>{subscribers.length}</strong>
          </div>
          <i className="fa-solid fa-users" style={{ fontSize: 32 }}></i>
        </div>

        <div className="subsusers-search">
          <i className="fa-solid fa-magnifying-glass"></i>
          <input
            type="text"
            placeholder="Поиск по имени, городу или телефону..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="subsusers-loading">
            <i className="fa-solid fa-spinner fa-spin"></i>
            <p>Загрузка подписчиков...</p>
          </div>
        ) : !business ? (
          <div className="subsusers-empty">
            <i className="fa-solid fa-store"></i>
            <h3>Магазин не найден</h3>
            <p>Не удалось найти магазин этого продавца.</p>
          </div>
        ) : filteredSubscribers.length === 0 ? (
          <div className="subsusers-empty">
            <i className="fa-solid fa-users"></i>
            <h3>{search ? "Ничего не найдено" : "Пока нет подписчиков"}</h3>
            <p>
              {search
                ? "Попробуй изменить поисковый запрос."
                : "Когда покупатели подпишутся на твой магазин, они появятся здесь."}
            </p>
          </div>
        ) : (
          <div className="subsusers-list">
            {filteredSubscribers.map((user) => (
              <div className="subsusers-card" key={user.id}>
                <img
                  className="subsusers-avatar"
                  src={user.avatar || "https://placehold.co/100x100?text=User"}
                  alt="Аватар"
                />

                <div className="subsusers-info">
                  <h3>
                    {`${user.firstname || ""} ${user.lastname || ""}`.trim() ||
                      "Покупатель"}
                  </h3>

                  {user.city && (
                    <p>
                      <i className="fa-solid fa-location-dot"></i>
                      {user.city}
                    </p>
                  )}

                  {user.numberphone && (
                    <p>
                      <i className="fa-solid fa-phone"></i>
                      {user.numberphone}
                    </p>
                  )}
                </div>

                <i
                  className="fa-solid fa-user-check"
                  style={{ color: "#16a34a", fontSize: 20 }}
                ></i>
              </div>
            ))}
          </div>
        )}
      </main>

      <SellerBottomnav />
    </div>
  );
}

export default Subsusers;
