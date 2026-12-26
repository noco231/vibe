 <p align="center">
  <img src="icons/icon-512.png" width="130" alt="Vibe">
</p>

<h1 align="center">V I B E</h1>

<p align="center">
  <b>Общение без лишнего.</b>
</p>

<p align="center">
  Современный веб-мессенджер с минималистичным интерфейсом и дизайном Liquid Glass.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/HTML5-18181b?style=for-the-badge&logo=html5">
  <img src="https://img.shields.io/badge/CSS3-18181b?style=for-the-badge&logo=css3">
  <img src="https://img.shields.io/badge/JavaScript-18181b?style=for-the-badge&logo=javascript">
  <img src="https://img.shields.io/badge/Firebase-18181b?style=for-the-badge&logo=firebase">
  <img src="https://img.shields.io/badge/Supabase-18181b?style=for-the-badge&logo=supabase">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-In_Development-8b5cf6?style=flat-square">
  <img src="https://img.shields.io/badge/Platform-Web-8b5cf6?style=flat-square">
  <img src="https://img.shields.io/badge/Design-Liquid_Glass-8b5cf6?style=flat-square">
</p>

---

## О проекте

**Vibe** — независимый веб-мессенджер, созданный
для удобного повседневного общения.

Главная идея проекта — объединить современный
визуальный стиль, простоту использования и
функциональность в одном приложении.

## Возможности

- Личные переписки в реальном времени.
- Групповые чаты.
- Регистрация и авторизация.
- Поиск пользователей.
- Настраиваемый профиль и аватар.
- Push-уведомления.
- Адаптивный интерфейс.
- Поддержка мобильных устройств и ПК.
- Поддержка PWA.
- Стеклянные элементы интерфейса и анимации.

## Дизайн

Vibe использует собственный визуальный стиль,
вдохновлённый концепцией Liquid Glass.

Полупрозрачные панели, мягкое размытие,
плавные переходы и минималистичные элементы
создают единое пространство для общения.

## Технологии

| Технология | Назначение |
|---|---|
| HTML5 | Структура приложения |
| CSS3 | Интерфейс и анимации |
| JavaScript | Логика приложения |
| Firebase Auth | Авторизация |
| Firebase Realtime Database | Сообщения и данные |
| Supabase | Поиск пользователей |
| OneSignal | Push-уведомления |
| Service Worker | Поддержка PWA |

## Запуск проекта

Клонируйте репозиторий:

```bash
git clone https://github.com/noco231/vibe.git
cd vibe
```

Запустите локальный веб-сервер:

```bash
python -m http.server 8080
```

Откройте в браузере:

http://localhost:8080

Для полноценного независимого развёртывания
необходимо настроить собственные проекты
Firebase, Supabase и OneSignal.

## Структура проекта

```text
vibe/
├── icons/
├── scripts/
├── style/
├── supabase/
├── push/
├── tests/
├── index.html
├── chat.html
├── profile.html
├── group.html
├── settings.html
├── database.rules.json
├── manifest.json
└── sw.js
```

## Безопасность

Проект использует авторизацию Firebase
и серверные правила доступа к данным.

Никогда не публикуйте приватные ключи,
пароли и административные токены.

Проект находится в активной разработке.
Сквозное шифрование не реализовано.

## Разработчик

Создано [noco231](https://github.com/noco231).

Если вам нравится проект, поставьте звезду
репозиторию на GitHub.

---

<p align="center">
  <b>V I B E</b>
</p>

<p align="center">
  Connect. Chat. Vibe.
</p>
