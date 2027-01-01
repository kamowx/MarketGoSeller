import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import axios from "axios";
import SellerBottomnav from "../components/SellerBottomnav";

const USERS_URL = "https://6aedd445a677fe0fc14f8ae2.mockapi.io/users";
const BUSINESS_URL = "https://6aedd445a677fe0fc14f8ae2.mockapi.io/buisness";
const TARIFFS_URL = "https://6b37debc8c3b7c2413197428.mockapi.io/pro";

const VIP_PRICE = 200;
const PRO_PRICE = 200;
const VIP_DAYS = 30;

function Sellerprofile() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [business, setBusiness] = useState(null);

  const [showBusiness, setShowBusiness] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showVip, setShowVip] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState("vip");
  const [showAutoReply, setShowAutoReply] = useState(false);
  const [autoReplyRus, setAutoReplyRus] = useState("");
  const [autoReplyEng, setAutoReplyEng] = useState("");

  const [tariffs, setTariffs] = useState([]);
  const [selectedTariffId, setSelectedTariffId] = useState("");

  const [editingBusiness, setEditingBusiness] = useState({
    name: "",
    avatar: "",
    adrescompany: "",
  });

  const [editingProfile, setEditingProfile] = useState({
    firstname: "",
    lastname: "",
    numberphone: "",
    city: "",
  });

  const [saving, setSaving] = useState(false);

  const getSellerData = async () => {
    const uid = localStorage.getItem("uid")?.replaceAll('"', "");

    if (!uid) {
      navigate("/sellersignin", { replace: true });
      return;
    }

    try {
      const usersResponse = await axios.get(USERS_URL);

      const currentUser = usersResponse.data.find(
        (item) => String(item.uid).replaceAll('"', "") === String(uid),
      );

      if (!currentUser || currentUser.role !== "seller") {
        localStorage.removeItem("uid");
        navigate("/sellersignin", { replace: true });
        return;
      }

      if (currentUser.status === "Новый") {
        navigate("/sellerinfo", { replace: true });
        return;
      }

      if (currentUser.status === "Ожидание") {
        navigate("/sellercheck", { replace: true });
        return;
      }

      if (
        currentUser.status !== "Подтвержденный" &&
        currentUser.status !== "Подтверждено"
      ) {
        navigate("/sellersignin", { replace: true });
        return;
      }

      setUser(currentUser);

      const businessResponse = await axios.get(BUSINESS_URL);

      let currentBusiness = businessResponse.data.find(
        (item) => String(item.userId) === String(currentUser.id),
      );

      const tariffsResponse = await axios.get(TARIFFS_URL);

      const activeTariffs = Array.isArray(tariffsResponse.data)
        ? tariffsResponse.data.filter(
            (item) => item.active === true || item.active === "true",
          )
        : [];

      setTariffs(activeTariffs);

      if (activeTariffs.length > 0) {
        setSelectedTariffId(String(activeTariffs[0].id));
      } else {
        setSelectedTariffId("");
      }

      // Проверяем окончание VIP
      if (currentBusiness?.vip) {
        const vipDate = new Date(currentBusiness.vip);

        if (
          Number.isNaN(vipDate.getTime()) ||
          vipDate.getTime() <= Date.now()
        ) {
          const response = await axios.put(
            `${BUSINESS_URL}/${currentBusiness.id}`,
            {
              ...currentBusiness,
              vip: "",
              subscriptionType: "",
              autoReply: "",
              autoReplyRus: "",
              autoReplyEng: "",
            },
          );

          currentBusiness = response.data;
        }
      }

      setBusiness(currentBusiness || null);
    } catch (error) {
      console.error("ОШИБКА ПОЛУЧЕНИЯ ДАННЫХ:", error);
      alert("Не удалось загрузить данные профиля");
    }
  };

  useEffect(() => {
    getSellerData();
  }, []);

  // ОТКРЫТИЕ РЕДАКТИРОВАНИЯ МАГАЗИНА
  const openBusiness = () => {
    if (!business) {
      alert("Информация о магазине не найдена");
      return;
    }

    setEditingBusiness({
      name: business.name || "",
      avatar: business.avatar || "",
      adrescompany: business.adrescompany || "",
    });

    setShowBusiness(true);
  };

  // СОХРАНЕНИЕ МАГАЗИНА
  const updateBusiness = async (e) => {
    e.preventDefault();

    if (!editingBusiness.name.trim()) {
      alert("Введите название магазина");
      return;
    }

    if (!editingBusiness.adrescompany.trim()) {
      alert("Введите адрес магазина");
      return;
    }

    try {
      setSaving(true);

      const response = await axios.put(`${BUSINESS_URL}/${business.id}`, {
        ...business,
        name: editingBusiness.name,
        avatar: editingBusiness.avatar,
        adrescompany: editingBusiness.adrescompany,
      });

      setBusiness(response.data);
      setShowBusiness(false);

      alert("Информация о магазине обновлена!");
    } catch (error) {
      console.error("ОШИБКА ОБНОВЛЕНИЯ МАГАЗИНА:", error);
      alert("Не удалось обновить магазин");
    } finally {
      setSaving(false);
    }
  };

  // ОТКРЫТИЕ ЛИЧНЫХ ДАННЫХ
  const openProfile = () => {
    if (!user) return;

    setEditingProfile({
      firstname: user.firstname || "",
      lastname: user.lastname || "",
      numberphone: user.numberphone || "",
      city: user.city || "",
    });

    setShowProfile(true);
  };

  // СОХРАНЕНИЕ ЛИЧНЫХ ДАННЫХ
  const updateProfile = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);

      const response = await axios.put(`${USERS_URL}/${user.id}`, {
        ...user,
        firstname: editingProfile.firstname,
        lastname: editingProfile.lastname,
        numberphone: editingProfile.numberphone,
        city: editingProfile.city,
      });

      setUser(response.data);
      setShowProfile(false);

      alert("Личные данные обновлены!");
    } catch (error) {
      console.error("ОШИБКА ОБНОВЛЕНИЯ ПРОФИЛЯ:", error);
      alert("Не удалось обновить данные");
    } finally {
      setSaving(false);
    }
  };

  // ЗАЯВКА НА СНЯТИЕ БЛОКИРОВКИ
  const sendUnblockRequest = async () => {
    if (!business || saving) return;

    if (business.status !== "Заблокирован") return;

    const confirmed = window.confirm(
      "Отправить заявку администрации на снятие блокировки?",
    );

    if (!confirmed) return;

    try {
      setSaving(true);

      const response = await axios.put(`${BUSINESS_URL}/${business.id}`, {
        ...business,
        status: "Ожидание на снятие блока",
      });

      setBusiness(response.data);

      alert("Заявка отправлена администрации");
    } catch (error) {
      console.log("Ошибка отправки заявки:", error);
      alert("Не удалось отправить заявку");
    } finally {
      setSaving(false);
    }
  };

  // ОТКРЫТИЕ НАСТРОЙКИ АВТООТВЕТА
  const openAutoReply = () => {
    if (!business) return;

    const active =
      business.vip && new Date(business.vip).getTime() > Date.now();

    if (!active) {
      alert("Для автоответа необходимо активировать VIP");
      return;
    }

    const oldAutoReply = String(business.autoReply || "");

    const oldIsRussian = /[а-яА-ЯёЁ]/.test(oldAutoReply);
    const oldIsEnglish = /[a-zA-Z]/.test(oldAutoReply);

    setAutoReplyRus(
      business.autoReplyRus || (oldIsRussian ? oldAutoReply : ""),
    );

    setAutoReplyEng(
      business.autoReplyEng ||
        (oldIsEnglish && !oldIsRussian ? oldAutoReply : ""),
    );

    setShowAutoReply(true);
  };

  const saveAutoReply = async (e) => {
    e.preventDefault();

    if (!business || saving) return;

    const active =
      business.vip && new Date(business.vip).getTime() > Date.now();

    if (!active) {
      alert("Срок VIP закончился. Автоответ недоступен");
      return;
    }

    try {
      setSaving(true);

      const response = await axios.get(`${BUSINESS_URL}/${business.id}`);
      const freshBusiness = response.data;
      const vipDate = new Date(freshBusiness.vip);

      if (
        !freshBusiness.vip ||
        Number.isNaN(vipDate.getTime()) ||
        vipDate.getTime() <= Date.now()
      ) {
        const expiredResponse = await axios.put(
          `${BUSINESS_URL}/${freshBusiness.id}`,
          {
            ...freshBusiness,
            vip: "",
            autoReply: "",
            autoReplyRus: "",
            autoReplyEng: "",
          },
        );

        setBusiness(expiredResponse.data);
        setShowAutoReply(false);

        alert("VIP закончился. Автоответ удалён");
        return;
      }

      const rusText = autoReplyRus.trim();
      const engText = autoReplyEng.trim();

      const updated = await axios.put(`${BUSINESS_URL}/${freshBusiness.id}`, {
        ...freshBusiness,
        autoReply: rusText,
        autoReplyRus: rusText,
        autoReplyEng: engText,
      });

      setBusiness(updated.data);
      setShowAutoReply(false);

      alert("Русский и английский автоответы сохранены!");
    } catch (error) {
      console.error("ОШИБКА СОХРАНЕНИЯ АВТООТВЕТА:", error);
      alert("Не удалось сохранить автоответ");
    } finally {
      setSaving(false);
    }
  };

  const buyVip = async () => {
    if (!user || !business || saving) return;

    try {
      setSaving(true);

      const [usersResponse, businessResponse, tariffsResponse] =
        await Promise.all([
          axios.get(USERS_URL),
          axios.get(BUSINESS_URL),
          axios.get(TARIFFS_URL),
        ]);

      const uid = localStorage.getItem("uid")?.replaceAll('"', "");

      const freshUser = usersResponse.data.find(
        (item) =>
          String(item.uid).replaceAll('"', "") === String(uid) &&
          String(item.id) === String(user.id),
      );

      const freshBusiness = businessResponse.data.find(
        (item) => String(item.id) === String(business.id),
      );

      const freshTariff = Array.isArray(tariffsResponse.data)
        ? tariffsResponse.data.find(
            (item) =>
              String(item.id) === String(selectedTariffId) &&
              (item.active === true || item.active === "true"),
          )
        : null;

      if (!freshUser || !freshBusiness) {
        alert("Не удалось найти данные продавца или магазина");
        return;
      }

      if (!freshTariff) {
        alert("Выбранный тариф больше недоступен");
        return;
      }

      const selectedPrice = Number(freshTariff.price);
      const selectedLimit = Number(freshTariff.productLimit);
      const selectedDuration = Number(freshTariff.duration);
      const selectedName = freshTariff.name;

      if (
        !Number.isFinite(selectedPrice) ||
        !Number.isFinite(selectedLimit) ||
        !Number.isFinite(selectedDuration) ||
        selectedPrice < 0 ||
        selectedLimit < 0 ||
        selectedDuration <= 0
      ) {
        alert("У выбранного тарифа некорректные данные");
        return;
      }

      if (
        freshBusiness.status === "Заблокирован" ||
        freshBusiness.status === "Ожидание на снятие блока"
      ) {
        setBusiness(freshBusiness);
        alert("Покупка VIP сейчас недоступна");
        return;
      }

      const sellerBalance = Number(freshUser.balance || 0);

      if (sellerBalance < selectedPrice) {
        alert("Недостаточно средств на балансе");
        return;
      }

      const admin = usersResponse.data.find((item) => item.role === "admin");

      if (!admin) {
        alert("Администратор не найден. Оплата не выполнена");
        return;
      }

      const adminBalance = Number(admin.balance || 0);

      const now = new Date();
      const currentVipDate = freshBusiness.vip
        ? new Date(freshBusiness.vip)
        : null;

      const vipStartDate =
        currentVipDate &&
        !Number.isNaN(currentVipDate.getTime()) &&
        currentVipDate.getTime() > now.getTime()
          ? currentVipDate
          : now;

      const vipEndDate = new Date(vipStartDate);
      vipEndDate.setDate(vipEndDate.getDate() + selectedDuration);

      // Списываем деньги с продавца
      const sellerResponse = await axios.put(`${USERS_URL}/${freshUser.id}`, {
        ...freshUser,
        balance: sellerBalance - selectedPrice,
      });

      // Начисляем деньги админу
      try {
        await axios.put(`${USERS_URL}/${admin.id}`, {
          ...admin,
          balance: adminBalance + selectedPrice,
        });
      } catch (adminError) {
        await axios.put(`${USERS_URL}/${freshUser.id}`, {
          ...sellerResponse.data,
          balance: sellerBalance,
        });

        throw adminError;
      }

      // Сохраняем дату окончания VIP
      try {
        const businessUpdate = await axios.put(
          `${BUSINESS_URL}/${freshBusiness.id}`,
          {
            ...freshBusiness,
            vip: vipEndDate.toISOString(),
            subscriptionType: selectedName,
            subscriptionTariffId: freshTariff.id,
            subscriptionName: selectedName,
            subscriptionProductLimit: selectedLimit,
            subscriptionPrice: selectedPrice,
          },
        );

        setBusiness(businessUpdate.data);
        setUser(sellerResponse.data);
        setShowVip(false);

        alert(
          `${selectedName} успешно куплен на ${selectedDuration} дней! Доступно товаров: ${selectedLimit}`,
        );
      } catch (vipError) {
        // Возвращаем деньги
        await axios.put(`${USERS_URL}/${freshUser.id}`, {
          ...sellerResponse.data,
          balance: sellerBalance,
        });

        await axios.put(`${USERS_URL}/${admin.id}`, {
          ...admin,
          balance: adminBalance,
        });

        throw vipError;
      }
    } catch (error) {
      console.error("ОШИБКА ПОКУПКИ VIP:", error);
      alert("Не удалось купить VIP. Попробуйте ещё раз");
    } finally {
      setSaving(false);
    }
  };

  // ФОРМАТ ДАТЫ VIP
  const formatVipDate = (value) => {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const businessBlocked = business?.status === "Заблокирован";

  const waitingUnblock = business?.status === "Ожидание на снятие блока";

  const vipActive =
    business?.vip && new Date(business.vip).getTime() > Date.now();

  return (
    <div className="seller-profile-page">
      <SellerBottomnav />

      <div className="seller-profile-container">
        <div className="seller-profile-header">
          <div>
            <span>КАБИНЕТ ПРОДАВЦА</span>
            <h1>Мой профиль</h1>
            <p>Управляйте информацией своего аккаунта</p>
          </div>

          <div className="seller-profile-avatar">
            <i className="fa-solid fa-user"></i>
          </div>
        </div>

        <div className="seller-profile-card">
          <div className="seller-profile-card-title">
            <div>
              <h2>Личная информация</h2>
              <p>Данные вашего аккаунта продавца</p>
            </div>

            <i className="fa-solid fa-user-pen"></i>
          </div>

          <div className="seller-profile-info">
            <div className="seller-profile-info-item">
              <span>Имя</span>
              <h3>{user?.firstname || "Не указано"}</h3>
            </div>

            <div className="seller-profile-info-item">
              <span>Фамилия</span>
              <h3>{user?.lastname || "Не указана"}</h3>
            </div>

            <div className="seller-profile-info-item">
              <span>Название магазина</span>
              <h3>{business?.name || "Не указано"}</h3>
            </div>

            <div className="seller-profile-info-item">
              <span>Номер телефона</span>
              <h3>{user?.numberphone || "Не указан"}</h3>
            </div>

            <div className="seller-profile-info-item">
              <span>Адрес магазина</span>
              <h3>{business?.adrescompany || "Не указан"}</h3>
            </div>

            <div className="seller-profile-info-item">
              <span>Город</span>
              <h3>{user?.city || "Не указан"}</h3>
            </div>

            <div className="seller-profile-info-item">
              <span>Оценка магазина</span>
              <h3>{business?.rating || "Не указано"}</h3>
            </div>

            <div className="seller-profile-info-item">
              <span>Количество оценок</span>
              <h3>{business?.quantityrating || "0"}</h3>
            </div>

            <div className="seller-profile-info-item">
              <h3>Отзывы</h3>
              <span>Нажмите чтобы посмотреть отзывы</span>
            </div>

            <div className="seller-profile-info-item seller-profile-full">
              <span>Баланс</span>
              <h3>{user?.balance ?? "Не указан"} сом</h3>
            </div>

            <div className="seller-profile-info-item seller-profile-full">
              <span>Статус магазина</span>
              <h3>{business?.status || "Активен"}</h3>
            </div>

            <div className="seller-profile-info-item seller-profile-full">
              <span>Подписка</span>
              <h3>
                {vipActive
                  ? `${business?.subscriptionName || business?.subscriptionType || "VIP PRO"} до ${formatVipDate(business.vip)} · ${business?.subscriptionProductLimit ?? 40} товаров`
                  : "Не активен"}
              </h3>
            </div>
          </div>
        </div>

        {/* VIP И ЗАЯВКА НА СНЯТИЕ БЛОКИРОВКИ */}
        {business && (
          <div className="seller-profile-vip">
            {businessBlocked ? (
              <>
                <div>
                  <h3>Магазин заблокирован</h3>
                  <p>
                    Отправьте заявку администрации для повторной проверки
                    магазина.
                  </p>
                </div>

                <button
                  onClick={sendUnblockRequest}
                  disabled={saving}
                  className="seller-profile-vip-button"
                >
                  <i className="fa-solid fa-paper-plane"></i>
                  {saving ? "Отправка..." : "Отправить на проверку"}
                </button>
              </>
            ) : waitingUnblock ? (
              <>
                <div>
                  <h3>Заявка отправлена</h3>
                  <p>Ожидайте решения администрации по снятию блокировки.</p>
                </div>

                <span className="seller-profile-vip-waiting">
                  <i className="fa-solid fa-clock"></i>
                  Ожидание проверки
                </span>
              </>
            ) : (
              <>
                <div>
                  <h3>
                    <i className="fa-solid fa-crown"></i> MarketGo PRO / VIP PRO
                  </h3>

                  <p>
                    {vipActive
                      ? `${business?.subscriptionName || business?.subscriptionType || "VIP PRO"} действует до ${formatVipDate(business.vip)}`
                      : "Выберите подписку для магазина."}
                  </p>

                  <strong>
                    {vipActive
                      ? `${business?.subscriptionPrice ?? ""} сом`
                      : "Доступные тарифы"}
                  </strong>
                </div>

                <button
                  onClick={() => setShowVip(true)}
                  className="seller-profile-vip-button"
                >
                  <i className="fa-solid fa-crown"></i>
                  {vipActive ? "Продлить подписку" : "Купить подписку"}
                </button>

                {vipActive && (
                  <button
                    type="button"
                    onClick={openAutoReply}
                    className="seller-profile-vip-button seller-profile-autoreply-button"
                  >
                    <i className="fa-solid fa-comment-dots"></i>
                    {business.autoReply
                      ? "Изменить автоответ"
                      : "Настроить автоответ"}
                  </button>
                )}
              </>
            )}
          </div>
        )}

        <div className="seller-profile-actions">
          <Link to="/chatmenu" className="seller-profile-action">
            <div className="seller-profile-action-icon">
              <i className="fa-solid fa-comment"></i>
            </div>

            <div>
              <h3>Мои сообщения</h3>
              <p>Отвечайте на сообщения</p>
            </div>

            <i className="fa-solid fa-chevron-right"></i>
          </Link>

          <Link
            to=""
            className="seller-profile-action"
            onClick={(e) => {
              e.preventDefault();
              openBusiness();
            }}
          >
            <div className="seller-profile-action-icon">
              <i className="fa-solid fa-store"></i>
            </div>

            <div>
              <h3>Мой магазин</h3>
              <p>Информация о вашем магазине</p>
            </div>

            <i className="fa-solid fa-chevron-right"></i>
          </Link>

          <Link to="/seller/products" className="seller-profile-action">
            <div className="seller-profile-action-icon">
              <i className="fa-solid fa-box"></i>
            </div>

            <div>
              <h3>Мои товары</h3>
              <p>Управление товарами магазина</p>
            </div>

            <i className="fa-solid fa-chevron-right"></i>
          </Link>

          <Link
            to=""
            className="seller-profile-action"
            onClick={(e) => {
              e.preventDefault();
              openProfile();
            }}
          >
            <div className="seller-profile-action-icon">
              <i className="fa-solid fa-pen-to-square"></i>
            </div>

            <div>
              <h3>Мои данные</h3>
              <p>Изменение личной информации</p>
            </div>

            <i className="fa-solid fa-chevron-right"></i>
          </Link>

          <button
            className="seller-profile-logout"
            onClick={() => {
              localStorage.removeItem("uid");
              navigate("/");
            }}
          >
            <i className="fa-solid fa-right-from-bracket"></i>
            Выйти из аккаунта
          </button>
        </div>
      </div>

      {/* НАСТРОЙКА VIP-АВТООТВЕТА */}
      {showAutoReply && (
        <div
          className="seller-business-modal-overlay"
          onClick={() => !saving && setShowAutoReply(false)}
        >
          <form
            className="seller-business-modal seller-autoreply-modal"
            onSubmit={saveAutoReply}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="seller-business-modal-close"
              onClick={() => setShowAutoReply(false)}
              disabled={saving}
            >
              <i className="fa-solid fa-xmark"></i>
            </button>

            <div className="seller-business-modal-title">
              <div className="seller-business-modal-icon">
                <i className="fa-solid fa-comment-dots"></i>
              </div>
              <h2>Автоответ магазина</h2>
              <p>
                Покупатель автоматически получит текст на своём языке при первом
                сообщении в чате.
              </p>
            </div>

            <label>🇷🇺 Быстрый ответ на русском</label>

            <div className="seller-autoreply-quick-buttons">
              <button
                type="button"
                onClick={() =>
                  setAutoReplyRus(
                    "Здравствуйте! Спасибо за обращение в наш магазин. Мы скоро ответим вам.",
                  )
                }
              >
                🇷🇺 Вставить русский ответ
              </button>
            </div>

            <label htmlFor="seller-auto-reply-rus">Русский автоответ</label>

            <textarea
              id="seller-auto-reply-rus"
              className="seller-autoreply-textarea"
              value={autoReplyRus}
              onChange={(e) => setAutoReplyRus(e.target.value)}
              placeholder="Введите русский автоответ"
              rows={4}
              maxLength={1000}
            />

            <span className="seller-autoreply-counter">
              {autoReplyRus.length}/1000
            </span>

            <label>🇬🇧 Быстрый ответ на английском</label>

            <div className="seller-autoreply-quick-buttons">
              <button
                type="button"
                onClick={() =>
                  setAutoReplyEng(
                    "Hello! Thank you for contacting our store. We will reply to you soon.",
                  )
                }
              >
                🇬🇧 Insert English reply
              </button>
            </div>

            <label htmlFor="seller-auto-reply-eng">English auto-reply</label>

            <textarea
              id="seller-auto-reply-eng"
              className="seller-autoreply-textarea"
              value={autoReplyEng}
              onChange={(e) => setAutoReplyEng(e.target.value)}
              placeholder="Enter English auto-reply"
              rows={4}
              maxLength={1000}
            />

            <span className="seller-autoreply-counter">
              {autoReplyEng.length}/1000
            </span>

            <button
              type="submit"
              className="seller-business-modal-save"
              disabled={saving}
            >
              <i className="fa-solid fa-check"></i>
              {saving ? "Сохранение..." : "Сохранить оба автоответа"}
            </button>

            {(business?.autoReplyRus ||
              business?.autoReplyEng ||
              business?.autoReply) && (
              <button
                type="button"
                className="seller-autoreply-delete"
                disabled={saving}
                onClick={() => {
                  setAutoReplyRus("");
                  setAutoReplyEng("");
                }}
              >
                Очистить оба текста
              </button>
            )}
          </form>
        </div>
      )}

      {showVip && (
        <div
          className="seller-business-modal-overlay"
          onClick={() => !saving && setShowVip(false)}
        >
          <div
            className="seller-business-modal seller-vip-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="seller-business-modal-close"
              onClick={() => setShowVip(false)}
              disabled={saving}
            >
              <i className="fa-solid fa-xmark"></i>
            </button>

            <div className="seller-business-modal-title">
              <div className="seller-business-modal-icon">
                <i className="fa-solid fa-crown"></i>
              </div>

              <h2>MarketGo подписка</h2>
              <p>Подписка для вашего магазина</p>
            </div>

            {tariffs.length > 0 ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: 10,
                  margin: "16px 0",
                }}
              >
                {tariffs.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    disabled={saving}
                    onClick={() => setSelectedTariffId(String(plan.id))}
                    style={{
                      padding: 12,
                      border:
                        selectedTariffId === String(plan.id)
                          ? "2px solid red"
                          : "1px solid #ccc",
                      borderRadius: 0,
                      background:
                        selectedTariffId === String(plan.id)
                          ? "#fff1f1"
                          : "#fff",
                      color: "#111",
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    <strong>{plan.name}</strong>
                    <p>
                      {plan.price} сом / {plan.duration} дней
                    </p>
                    <p>Автоответ</p>
                    <p>До {plan.productLimit} товаров</p>
                    <span>
                      {selectedTariffId === String(plan.id)
                        ? "Выбран"
                        : "Выбрать"}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p>Сейчас нет активных тарифов.</p>
            )}

            {(() => {
              const selectedTariff = tariffs.find(
                (item) => String(item.id) === String(selectedTariffId),
              );

              return (
                <>
                  <div className="seller-vip-price">
                    <strong>
                      {selectedTariff
                        ? `${selectedTariff.name} · ${selectedTariff.price} сом`
                        : "Нет доступных тарифов"}
                    </strong>
                    <span>
                      {selectedTariff ? `${selectedTariff.duration} дней` : ""}
                    </span>
                  </div>

                  <div className="seller-vip-payment-info">
                    <p>
                      Ваш баланс: <strong>{user?.balance ?? 0} сом</strong>
                    </p>

                    <p>
                      После покупки:{" "}
                      <strong>
                        {Math.max(
                          0,
                          Number(user?.balance || 0) -
                            Number(selectedTariff?.price || 0),
                        )}{" "}
                        сом
                      </strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    className="seller-business-modal-save"
                    onClick={buyVip}
                    disabled={saving || !selectedTariff}
                  >
                    <i className="fa-solid fa-check"></i>
                    {saving
                      ? "Оплата..."
                      : selectedTariff
                        ? `Оплатить ${selectedTariff.price} сом`
                        : "Нет активных тарифов"}
                  </button>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* РЕДАКТИРОВАНИЕ МАГАЗИНА */}
      {showBusiness && (
        <div
          className="seller-business-modal-overlay"
          onClick={() => setShowBusiness(false)}
        >
          <form
            className="seller-business-modal"
            onSubmit={updateBusiness}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="seller-business-modal-close"
              onClick={() => setShowBusiness(false)}
            >
              <i className="fa-solid fa-xmark"></i>
            </button>

            <div className="seller-business-modal-title">
              <div className="seller-business-modal-icon">
                <i className="fa-solid fa-store"></i>
              </div>

              <h2>Мой магазин</h2>
              <p>Информация и настройки вашего магазина</p>
            </div>

            <div className="seller-business-modal-image">
              {editingBusiness.avatar ? (
                <img src={editingBusiness.avatar} alt="Фото магазина" />
              ) : (
                <i className="fa-solid fa-store"></i>
              )}
            </div>

            <label>Название компании</label>
            <input
              type="text"
              value={editingBusiness.name}
              onChange={(e) =>
                setEditingBusiness({
                  ...editingBusiness,
                  name: e.target.value,
                })
              }
              placeholder="Название магазина"
            />

            <label>Фото магазина (ссылка)</label>
            <input
              type="text"
              value={editingBusiness.avatar}
              onChange={(e) =>
                setEditingBusiness({
                  ...editingBusiness,
                  avatar: e.target.value,
                })
              }
              placeholder="https://example.com/image.jpg"
            />

            <label>Адрес магазина</label>
            <input
              type="text"
              value={editingBusiness.adrescompany}
              onChange={(e) =>
                setEditingBusiness({
                  ...editingBusiness,
                  adrescompany: e.target.value,
                })
              }
              placeholder="Введите адрес магазина"
            />

            <button
              type="submit"
              className="seller-business-modal-save"
              disabled={saving}
            >
              <i className="fa-solid fa-check"></i>
              {saving ? "Сохранение..." : "Сохранить изменения"}
            </button>
          </form>
        </div>
      )}

      {/* РЕДАКТИРОВАНИЕ ЛИЧНЫХ ДАННЫХ */}
      {showProfile && (
        <div
          className="seller-business-modal-overlay"
          onClick={() => setShowProfile(false)}
        >
          <form
            className="seller-business-modal"
            onSubmit={updateProfile}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="seller-business-modal-close"
              onClick={() => setShowProfile(false)}
            >
              <i className="fa-solid fa-xmark"></i>
            </button>

            <div className="seller-business-modal-title">
              <div className="seller-business-modal-icon">
                <i className="fa-solid fa-user-pen"></i>
              </div>

              <h2>Мои данные</h2>
              <p>Редактирование личной информации</p>
            </div>

            <label>Имя</label>
            <input
              type="text"
              value={editingProfile.firstname}
              onChange={(e) =>
                setEditingProfile({
                  ...editingProfile,
                  firstname: e.target.value,
                })
              }
              placeholder="Введите имя"
            />

            <label>Фамилия</label>
            <input
              type="text"
              value={editingProfile.lastname}
              onChange={(e) =>
                setEditingProfile({
                  ...editingProfile,
                  lastname: e.target.value,
                })
              }
              placeholder="Введите фамилию"
            />

            <label>Номер телефона</label>
            <input
              type="text"
              value={editingProfile.numberphone}
              onChange={(e) =>
                setEditingProfile({
                  ...editingProfile,
                  numberphone: e.target.value,
                })
              }
              placeholder="Введите номер телефона"
            />

            <label>Город</label>
            <select
              value={editingProfile.city}
              onChange={(e) =>
                setEditingProfile({
                  ...editingProfile,
                  city: e.target.value,
                })
              }
            >
              <option value="">Выберите город</option>
              <option value="Бишкек">Бишкек</option>
              <option value="Ош">Ош</option>
              <option value="Манас">Манас</option>
            </select>

            <button
              type="submit"
              className="seller-business-modal-save"
              disabled={saving}
            >
              <i className="fa-solid fa-check"></i>
              {saving ? "Сохранение..." : "Сохранить изменения"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default Sellerprofile;
