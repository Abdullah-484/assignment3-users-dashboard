import React, { useState, useEffect, useRef } from "react";

const iconPaths =
{
    dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M20 21v-2a4 4 0 0 0-3-3.9 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 4a4 4 0 0 1 0 7",
    training: "M4 19V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14 M4 19a2 2 0 0 1 2-2h14 M4 19a2 2 0 0 0 2 2h14 M8 7h8 M8 11h6",
    plus: "M12 5v14 M5 12h14",
    search: "M15.5 15.5 21 21 M10.5 17a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13",
    shield: "M12 3 20 6v6c0 4.8-4.7 8.2-8 10-3.3-1.8-8-5.2-8-10V6z M8.5 12l2.5 2.5 4.5-5",
    refresh: "M20 11a8 8 0 1 0-2 6 M20 4v7h-7",
    arrow: "M5 12h14m-5-5 5 5-5 5",
    edit: "M12 20h9 M16.5 3.5l4 4L8 20H4v-4z",
    trash: "M3 6h18 M8 6V4h8v2 M5 6l1 14h12l1-14 M10 10v6 M14 10v6",
    mail: "M3 5h18v14H3z M3 6l9 7 9-7",
    location: "M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12 M12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
    phone: "M5 3 9 7l-2 3c2 4 4 6 7 7l3-2 4 4-2 2C10 21 3 14 3 5z",
    clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l4 2",
    check: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M8 12l3 3 5-6",
    team: "M3 3h18v18H3z M7 7h3 M14 7h3 M7 11h3 M14 11h3 M10 21v-6h4v6",
    upload: "M12 16V3 M7 8l5-5 5 5 M4 15v6h16v-6",
    close: "M6 6l12 12 M18 6 6 18",
    logout: "M10 17l5-5-5-5 M15 12H3 M12 3h8v18h-8"
};

export function Icon({ name, size = 19 })
{
    return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        <path d={iconPaths[name]} />
    </svg>;
}

function safePhoto(value)
{
    if (!value) return "";
    if (value.length <= 180000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value)) return value;
    try
    {
        const url = new URL(value);
        if (url.protocol === "https:" && url.hostname === "randomuser.me" && url.pathname.startsWith("/api/portraits/") && !url.username && !url.password && !url.port)
            return url.href;
    }
    catch {}
    return "";
}

export function Avatar({ user, large = false })
{
    const [broken, setBroken] = useState(false);
    const url = safePhoto(user.avatar_url);
    useEffect(() => setBroken(false), [url]);
    const initials = (user.name?.trim() || "?").split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
    return <div className={"avatar" + (large ? " large" : "")}>
        {url && !broken ? <img src={url} alt={user.name + " profile"} onError={() => setBroken(true)} referrerPolicy="no-referrer" /> : initials}
    </div>;
}

export function Progress({ value, label = "Training completion" })
{
    return <div className="progress-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Number(value)}>
        <span style={{ width: Math.max(0, Math.min(100, Number(value) || 0)) + "%" }} />
    </div>;
}

export function Modal({ title, subtitle, children, onClose, busy = false, wide = false })
{
    const dialog = useRef(null);
    useEffect(() =>
    {
        const element = dialog.current;
        element.showModal();
        return () =>
        {
            if (element.open) element.close();
        };
    }, []);
    return <dialog ref={dialog} className={wide ? "modal wide" : "modal"} aria-label={title} onCancel={event =>
    {
        event.preventDefault();
        if (!busy) onClose();
    }}>
        <div className="modal-heading">
            <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
            <button className="icon-button" aria-label="Close dialog" disabled={busy} onClick={onClose}><Icon name="close" /></button>
        </div>
        {children}
    </dialog>;
}
export function Stat({ label, value, detail, icon, tone })
{
    return <article className="stat-card"><div className="split"><span>{label}</span><span className={"stat-icon " + tone}><Icon name={icon} size={21} /></span></div><strong>{value}</strong><p>{detail}</p></article>;
}
