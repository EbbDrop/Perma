"use client";

import {
  Authenticated,
  AuthLoading,
  ReactMutation,
  Unauthenticated,
  useConvexAuth,
  useMutation,
  useQuery,
} from "convex/react";
import { api } from "../convex/_generated/api";
import { useAuthActions } from "@convex-dev/auth/react";

import { Doc, Id } from "../convex/_generated/dataModel";
import { CountsData, CountsDataExtra, SlotWithSelected } from "../convex/schedule";

import { ChangeEvent, ReactElement, useEffect, useState, useRef } from "react";
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes } from "react-router";
import { DateTime } from "luxon";
import useLocalStorageState from 'use-local-storage-state';

import EtnaImg from "./static/etna.svg?react";
import EtnaImgAlt from "./static/etnaAlt.svg?react";
import LogoLight from "./static/logoLight.svg?react";
import loadingWhite from "./static/loadingWhite.png";
import loadingBlack from "./static/loadingBlack.png";

function Loading() {
  return (<div className="loading-container">
    <div className="loading" aria-label="loading animation">
      <picture>
        <source srcSet={loadingWhite}  media="(prefers-color-scheme: dark)"/>
        <img width="256" height="10240" src={loadingBlack} role="presentation"/>
      </picture>
    </div>
    <h3>Aan het laden</h3>
  </div>)
}

export default function App() {
  const [useAltImg, _] = useState(() => Math.random() > 0.99);

  let isAdmin = false;
  let name = "";
  let icon = <></>;
  let user;
  try {
    user = useQuery(api.usersAndGroups.user, {});
  } catch {}

  if (user !== undefined) {
    isAdmin = user.admin;
    name = user.name;
    if (user.image !== undefined && user.image.length >= 0) {
      icon = (<span>{user.image}&nbsp;</span>);
    }
  }
  
  return (
    <BrowserRouter>
      <nav>
        <div className="logo-wrapper-for-safari-on-ios">
          {useAltImg ? <EtnaImgAlt className="logo-top" role="presentation"/> : <EtnaImg className="logo-top" role="presentation"/>}
        </div>
        <Authenticated>
          <NavLink to="/" end>Schema</NavLink>
          <NavLink to="/invullen" end>Invullen</NavLink>
          {isAdmin ?
            <NavLink to="/admin" end>Admin</NavLink> : null
          }
          <span id="sign-out">
            {icon}
            <NavLink to="/me" end>{name}</NavLink>
            {" "}
            <SignOutButton/>
          </span>
        </Authenticated>
      </nav>
      <div id="scroll-box">
        <main>
          <Authenticated>
            <Routes>
              <Route index element={<>
                <title>Perma | Schema</title>
                <Schedule />
              </>}/>
              <Route path="invullen" element={<>
                <title>Perma | Invullen</title>
                <FillIn />
              </>}/>
              <Route path="me" element={<>
                <title>Perma | Ik</title>
                <Me/>
              </>}/>
              <Route path="admin" element={<Admin />}>
                <Route index element={<>
                  <title>Perma | Maak Schema</title>
                  <AdminSetPerformer />
                </>} />
                <Route path="slots" element={<div className="main-layout">
                  <title>Perma | Sifts bewerken</title>
                  <AdminEditSlots />
                  <hr />
                  <h2>Shift soorten</h2>
                  <AdminEditTypes />
                </div>} />
                <Route path="events" element={<>
                  <title>Perma | Evenementen</title>
                  <AdminEditEvents />
                </>} />
                <Route path="users" element={<>
                  <title>Perma | Kot genoten</title>
                  <AdminEditUsers />
                </>} />
              </Route>
              <Route path="loading" element={<>
                <title>Perma | 🥚</title>
                <Loading />
              </>} />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </Authenticated>
          <Unauthenticated>
                <title>Perma | Log in</title>
            <SignInForm />
          </Unauthenticated>
          <AuthLoading>
            <Loading />
          </AuthLoading>
        </main>
        <footer>
          Gemaakt door <a href="https://ebbdrop.com">
            Ebbe
            <LogoLight className="logo-btm" role="presentation"/>
            Steenhoudt
          </a>
        </footer>
      </div>
    </ BrowserRouter>
  );
}

function SignOutButton() {
  const { isAuthenticated } = useConvexAuth();
  const { signOut } = useAuthActions();
  return (
    <>
      {isAuthenticated && (
        <button onClick={() => void signOut()}>Log uit</button>
      )}
    </>
  );
}

function SignInForm() {
  const groups = useQuery(api.usersAndGroups.allGroups, {}) ?? [];

  const { signIn } = useAuthActions();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="main-layout">
      <form
        id="login"
        onSubmit={(e) => {
          e.preventDefault();
          const formData = new FormData(e.target as HTMLFormElement);
          void signIn("password", formData).catch(_ => {
            setError("Foute naam of wachtwoord. (Vraag de perma-verantwoordelijke om jouw wachtwoord te veranderen als je het bent vergeten.)");
          });
        }}
      >
        <label>
          Groep
          <select name="group">
            {...groups.map(group => {
              return <option value={group._id} key={group._id}>{group.name}</option>;
            })}
          </select>
        </label>
        <label>
          Naam
          <input type="text" name="name" required />
        </label>
        <label>
          Password
          <input type="password" name="password" required />
        </label>
        <button type="submit">Login</button>
        {error && (
          <div className="error">
            {error}
          </div>
        )}
      </form>
    </div>
  );
}

function userToString(user: {name: string, image?: string}): string {
  if (user.image !== undefined && user.image.length >= 0) {
    return user.image + " " + user.name;
  } else {
    return user.name
  }
}

function Me() {
  const me = useQuery(api.usersAndGroups.user, {});
  const eventTypes = useQuery(api.events.eventTypes, {});

  const updateUserName = useMutation(api.usersAndGroups.updateUserName);
  const updateUserPassword = useMutation(api.usersAndGroups.updateUserPassword);

  const imageRef = useRef<HTMLInputElement>(null)
  const updateUserImage = useMutation(api.usersAndGroups.updateUserImage)
    .withOptimisticUpdate((local_store, args) => {
      const me = local_store.getQuery(api.usersAndGroups.user, {});
      if (me === undefined) {
        return;
      }
      const newMe = structuredClone(me);
      newMe.image = args.image;
      local_store.setQuery(api.usersAndGroups.user, {}, newMe);
    });
  const updateCalendarSettings = useMutation(api.usersAndGroups.updateUserCalendarSettings);

  useEffect(() => {
      if (imageRef.current !== null && imageRef.current == document.activeElement) {
        imageRef.current.select();
      }
  }, [me?.image]);

  if (me === undefined || eventTypes === undefined) {
    return <Loading />;
  }

  const baseUrl = import.meta.env.VITE_CONVEX_SITE_URL as string
  const calendarUrl = `${baseUrl}/calendar.ics?group=${me.group}&user=${me._id}`;

  return (
    <div className="main-layout columns-layout">
      <div className="small-colum">
        <div className="edit-list">
          <label>
            Naam:
            <input
              onBlur={e => void updateUserName({
                  name: e.target.value,
              })}
              defaultValue={me.name}
            />
          </label>
          <label>
            Emoji:
            <input
              size={1}
              ref={imageRef}
              onFocus={e => e.target.select()}
              onChange={e => void updateUserImage({
                  image: e.target.value,
              })}
              value={me.image ?? ""}
            />
          </label>
          <button onClick={_ => {
            const password = window.prompt("Nieuw password");
            if (password !== null) {
              void updateUserPassword({password});
            }
          }}>verander password</button>
        </div>
        <br/>
        <hr/>
        <h4>Kalender:</h4>
        <div className="make-it-behave">
          <span>Voeg deze link toe aan je kalenderapp om jouw permanentieschema te linken aan je kalender:</span>
          <div className="url-box">{calendarUrl}</div>
        </div>
        <br/>
        <h5>Kalender instellingen:</h5>
        <div className="options-rows">
          <label className="option">
            Toon enkel waneer ik perma heb
            <input
              type="radio"
              name="showAll"
              onChange={_ => {
                updateCalendarSettings({
                    showAllSlots: false,
                });
              }}
              checked={!me.calendarSettings.showAllSlots}
            />
          </label>
          <label className="option">
            Toon wie waneer perma heeft
            <input
              type="radio"
              name="showAll"
              onChange={_ => {
                updateCalendarSettings({
                    showAllSlots: true,
                });
              }}
              checked={me.calendarSettings.showAllSlots}
            />
          </label>
        </div>
        <hr/>
        <div className="options-rows">
          <label className="option">
            Toon shiften zonder vaste tijd (zoals koken) als een hele dag event
            <input
              type="checkbox"
              name="showAll"
              onChange={e => {
                updateCalendarSettings({
                    hiddenTimeAsAllDay: e.target.checked,
                });
              }}
              checked={me.calendarSettings.hiddenTimeAsAllDay}
            />
          </label>
        </div>
        <br/>
        <br/>
        <h5>Evenementen:</h5>
        <span>Welke andere evenementen will je dat er ook ik jou kalender worden opgenomen:</span>
        <div className="options-rows">
          {...eventTypes.map(et => (
            <label
              key={et._id}
              className="option"
            >
              {et.name}
              <input
                type="checkbox"
                checked={!me.calendarSettings.hiddenEventTypes.includes(et._id)}
                onChange={e => void updateCalendarSettings({
                  updateType: {
                    type: et._id,
                    hidden: !e.target.checked,
                  }
                })}
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

function slotStrings(slot: Doc<"slots">) {
    const start = DateTime.fromISO(slot.start).toLocal();
    const end = DateTime.fromISO(slot.end).toLocal();

    const dayString = start.toLocaleString({ weekday: "long", day: "2-digit", month: "2-digit" }, { locale: "nl-BE" });
    
    let fullName = <span>{slot.name}</span>;
    if (slot.showTime) {
      const startHour = start.toLocaleString(DateTime.TIME_SIMPLE, { locale: "nl-BE" });
      let endHour;
      if (end.hasSame(start, "day")) {
        endHour = end.toLocaleString(DateTime.TIME_SIMPLE, { locale: "nl-BE" });
      } else {
        endHour = end.toLocaleString({ weekday: 'short', hour: '2-digit', minute: '2-digit' }, { locale: "nl-BE" });
      }

      fullName = <span>{slot.name} <span className="slot-time-range">({startHour} tot {endHour})</span></span>
    }

    return {start, end, dayString, fullName};
}

function farDateWarning(date: DateTime) {
  const diff = Math.trunc(date.toLocal().diffNow("days").days);
  if (diff < 0 || diff >= 7) {
    if (diff < -1) {
      return `(${-diff} dagen geleden)`;
    } else if (diff < 0) {
      return `(${-diff} dag geleden)`;
    } else {
      return `(Over ${diff} dagen)`;
    }
  }
  return null;
}

function CountsTable({ data, extraData }: { data: CountsData, extraData?: CountsDataExtra }) {
  return (<div className="table-holder">
    <table className="spacius-table">
      <thead>
        <tr>
          <th className="table-empty" role="presentation"></th>
          {...data.types.map(t => (<th>
            {t.name}
          </th>))}
        </tr>
      </thead>
      <tbody>
        {...data.users.map(u => (<tr>
          <td scope="row">{userToString(u)}</td>
          {...data.types.map(t => (<td>
            {t.counts[u._id] ?? 0}
            {extraData && (<span className="table-extra-data"> ({(extraData[t._id] ?? {})[u._id] ?? 0})</span>)}
          </td>))}
        </tr>))}
        <tr className="table-empty-row" aria-hidden="true">
        </tr>
      </tbody>
      <tfoot>
        <tr className="table-important">
          <td scope="row">Gemiddelde</td>
          {...data.types.map(t => (<td>
            {(t.sum / data.out_of).toFixed(1)}
          </td>))}
        </tr>
      </tfoot>
    </table>
  </div>);
}

function Schedule() {
  const [editEnabled, setEditEnabled] = useState(false);
  const [now, setNow] = useState(DateTime.now());
  useEffect(() => {setTimeout(() => setNow(DateTime.now()), 60000)}, [now]);

  const setPerformer = useMutation(api.schedule.slotsSetPerformer)
    .withOptimisticUpdate((local_store, args) => {
      const slots = local_store.getQuery(api.schedule.slots, {state: "published"})?.slice();
      if (slots === undefined) {
        return;
      }
      const idx = slots.findIndex(s => s._id === args.slot);
      if (idx < 0) {
        return;
      }
      const slot = structuredClone(slots[idx]);
      slot.performer = args.performer;
      slots[idx] = slot;
      local_store.setQuery(api.schedule.slots, {state: "published"}, slots);
    });

  const user = useQuery(api.usersAndGroups.user, {});
  const users = useQuery(api.usersAndGroups.users, {});
  const counts = useQuery(api.schedule.countsTable, {});
  const slots = useQuery(api.schedule.slots, {state: "published"});
  if (slots === undefined || user === undefined || users === undefined || counts === undefined) {
    return <Loading />;
  }

  const rightNow = [];
  const htmlData = [];
  let lastDayString = undefined;

  for (const slot of slots) {
    const { start, end, dayString, fullName } = slotStrings(slot);
    if (lastDayString !== dayString) {
      lastDayString = dayString;
      htmlData.push(<h3 className="day-title">{dayString} {farDateWarning(start)}</h3>);
    }

    const isHappeningNow = start <= now && now <= end && slot.showTime;
    if (isHappeningNow && slot.performer !== undefined) {
      const performer = users.find(u => u._id == slot.performer);

      if (performer !== undefined) {
        rightNow.push({
          slotName: slot.name,
          performerName: userToString(performer),
        })
      }
    }

    const you = slot.performer === user._id;

    htmlData.push(
      <label key={slot._id} className={"slot" + (you ? " you" : "") + (isHappeningNow ? " now" : "")}>
        {fullName}
        <select
          onChange={event => {
            event.preventDefault();
            let performer = undefined;
            if (event.target.value !== "") {
              performer = event.target.value as Id<"users">;
            }

            void setPerformer({
              slot: slot._id,
              performer,
            })
          }}
          value={slot.performer ?? ""}
          disabled={!editEnabled}
          role={editEnabled ? "combobox" : "none"}
        >
          <option value="" aria-label="Niemand"></option>
          {...users.map(u => userToOption(u))}
        </select>
    </label>);
  }
  if (htmlData.length === 0) {
    htmlData.push(<h3>(Nog) geen shiften</h3>);
  }

  let rightNowHtml = null;
  if (rightNow.length === 1) {
    rightNowHtml = (<div id="right-now" role="note">Heeft nu perma: <strong className="right-now-name">{rightNow[0].performerName}</strong> ({rightNow[0].slotName})</div>);
  } else if (rightNow.length > 1) {
    rightNowHtml = (<div id="right-now" role="note">Hebben nu perma: {...rightNow.flatMap(e => [", ", (<span>{e.slotName}: <strong className="right-now-name">{e.performerName}</strong></span>)]).slice(1)}</div>);
  }

  return (<div className="main-layout">
    {rightNowHtml}
    <div className="columns-layout">
      <div className="small-colum">
        <div className="schedule-container">
          {...htmlData}
        </div>
        <hr />
        {editEnabled ? (<p>
            Gebruik de knoppen hierboven om het schema aan te passen.
          </p>) : (<p>
            Wissel je met iemand? Klik dan op de deze knop en pas het aan hierboven: 
            {" "}<button
              onClick={_ => void setEditEnabled(!editEnabled)}
              className={editEnabled ? "button-active" : ""}
            >
              Pas schema aan
            </button>
          </p>)
        }
      </div>
      <div className="table-column">
        <div className="sticky">
          <h2>Overzicht</h2>
          <CountsTable data={counts}/>
        </div>
      </div>
    </div>
  </div>);
}

function userToOption(user: {_id: Id<"users">, name: string, image?: string}): ReactElement {
  return (
    <option
      value={user._id}
      key={user._id}
    >
      {userToString(user)}
    </option>
  );
}

function AdminEditSlots() {
  const newUpcomingSlot = useMutation(api.schedule.newUpcomingSlot);
  const updateUpcomingSlot = useMutation(api.schedule.updateUpcomingSlot).withOptimisticUpdate((local_store, args) => {
    const slots = local_store.getQuery(api.schedule.slots, {state: "upcoming+hidden"})?.slice();
    if (slots === undefined) {
      return;
    }
    const idx = slots.findIndex(s => s._id == args.slot);
    if (idx < 0) {
      return;
    }
    const slot = structuredClone(slots[idx]);
    if (args.data.end !== undefined) {
      slot.end = args.data.end;
    }
    if (args.data.start !== undefined) {
      slot.start = args.data.start;
    }
    if (args.data.type !== undefined) {
      slot.type = args.data.type;
    }
    if (args.data.name !== undefined) {
      slot.name = args.data.name;
    }
    if (args.data.showTime !== undefined) {
      slot.showTime = args.data.showTime;
    }
    if (args.data.state !== undefined) {
      slot.state = args.data.state;
    }
    slots[idx] = slot;
    local_store.setQuery(api.schedule.slots, {state: "upcoming+hidden"}, slots);
  });
  const deleteUpcomingSlot = useMutation(api.schedule.deleteUpcomingSlot);
  const rangeEditUpcomingSlos = useMutation(api.schedule.rangeEditUpcomingSlots);
  
  const types = useQuery(api.schedule.slotTypes, {});
  const slots = useQuery(api.schedule.slots, {state: "upcoming+hidden"});
  if (slots === undefined || types === undefined) {
    return <Loading />;
  }

  const htmlDataSlots = [];
  let lastDayString = undefined;

  const toLocal = (utc: string) => {
    const date = DateTime.fromISO(utc).toLocal().toISO({includeOffset: false});
    if (date === null) {
      return undefined;
    }
    return date;
  };

  for (const slot of slots) {
    const { start, dayString } = slotStrings(slot);
    if (lastDayString !== dayString) {
      lastDayString = dayString;

      const startRange = start.startOf('day').toUTC().toISO() as string;
      const endRange = start.endOf('day').toUTC().toISO() as string;

      htmlDataSlots.push(<div className="day-title-big">
        <span>{dayString}</span>
        <div className="day-title-buttons">
          <button onClick={_ => {
            void rangeEditUpcomingSlos({
                startRange,
                endRange,
                moveDays: 1,
                action: "copy",
            })
          }}>copier naar volgende dag</button>
          <button onClick={_ => {
            void rangeEditUpcomingSlos({
                startRange,
                endRange,
                moveDays: 0,
                action: "delete",
            })
          }}>verwijder dag</button>
        </div>
      </div>);
    }

    function onChange(param: string, type: "dt" | "text" | "id") {
      return (event: ChangeEvent<HTMLInputElement, HTMLInputElement> | ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
        const data: Record<string, string | boolean | null> = {};
        let value: string | boolean | null = "";
        if (type === "text") {
          value = event.target.value;
        } else if (type == "dt"){
          if (event.nativeEvent.type !== "input") {
            return;
          }
          value = DateTime.fromISO(event.target.value).toUTC().toISO() as string;
        } else if (type === "id") {
          value = event.target.value || null;
        }
        data[param] = value;
        void updateUpcomingSlot({
          slot: slot._id,
          data,
        })
      }
    }

    htmlDataSlots.push(<div key={slot._id} className="slot edit-row">
      <label>
        Naam: 
        <input type="text" onBlur={onChange("name", "text")} defaultValue={slot.name}/>
      </label>
      <label>
        Shift soort: 
        <select onChange={onChange("type", "id")} value={slot.type ?? ""}>
          <option value="" aria-label="Niemand">--</option>
          {...types.map(t => <option value={t._id}>{t.name}</option>)}
        </select>
      </label>
      <label>
        Van: 
        <input type="datetime-local" onChange={onChange("start", "dt")} value={toLocal(slot.start)}/>
      </label>
      <label>
        Tot: 
        <input type="datetime-local" onChange={onChange("end", "dt")} value={toLocal(slot.end)}/>
      </label>
      <label>
        Toon tijd in schema:
        <input type="checkbox" onChange={e => {
          void updateUpcomingSlot({
            slot: slot._id,
            data: {
              showTime: e.target.checked,
            }
          })
        }} checked={slot.showTime}/>
      </label>
      <label>
        Verborgen:
        <input type="checkbox" onChange={e => {
          void updateUpcomingSlot({
            slot: slot._id,
            data: {
              state: e.target.checked ? "hidden" : "upcoming",
            }
          })
        }} checked={slot.state == "hidden"}/>
      </label>
      <button onClick={_ => void deleteUpcomingSlot({slot: slot._id})}>verwijder</button>
    </div>);
  }
  if (htmlDataSlots.length === 0) {
    htmlDataSlots.push(<div>Nog geen shiften gemaakt</div>);
  }

  return (<>
    <div className="admin-bulk-edit-buttons">
      <button onClick={_ => void rangeEditUpcomingSlos({
          startRange: DateTime.fromMillis(0).toUTC().toISO() as string,
          endRange: DateTime.fromObject({year: 5000}).toUTC().toISO() as string,
          moveDays: -7,
          action: "move"
      })}>Verplaats 1 week achteruit</button>
      <button onClick={_ => void rangeEditUpcomingSlos({
          startRange: DateTime.fromMillis(0).toUTC().toISO() as string,
          endRange: DateTime.fromObject({year: 5000}).toUTC().toISO() as string,
          moveDays: 7,
          action: "move"
      })}>Verplaats 1 week vooruit</button>
      <button onClick={_ => void newUpcomingSlot({})}>Voeg nieuwe shift toe</button>
    </div>
    <div className="schedule-container">
      {...htmlDataSlots}
    </div>
  </>);
}

function AdminEditTypes() {
  const addType = useMutation(api.schedule.addSlotTypes);
  const updateType = useMutation(api.schedule.updateSlotTypes);
  const deleteType = useMutation(api.schedule.deleteSlotTypes);

  const types = useQuery(api.schedule.slotTypes, {});
  if (types === undefined) {
    return <Loading />;
  }

  const htmlData = [];
  for (const type of types) {
    htmlData.push(<div key={type._id}>
      <input type="text" onBlur={e => void updateType({
          name: e.target.value,
          slotType: type._id,
      })} defaultValue={type.name} />
      <span> </span>
      <button onClick={_ => {
        const ok = window.confirm("Ben je zeker dat je de shift soort \"" + type.name + "\" wilt verwijderen?");
        if (ok === true) {
          void deleteType({slotType: type._id})
        }
      }}>verwijder</button>
    </div>);
  }

  return (<>
    <span>Sift soorten worden gebruikt om de totaal opgenomen siften te bereken. Eén totaal per shift soort per persoon. <strong>Pas op met het verwijderen van een shift soort, all total van die soort gaan dan ook verloren.</strong></span>
    <br/>
    <br/>
    <div className="edit-list">{...htmlData}</div>
    <br/>
    <button onClick={_ => void addType()}>Voeg shift soort toe</button>
  </>);
}

function AdminSetPerformerList(slots: SlotWithSelected[], setPerformer: ReactMutation<typeof api.schedule.slotsSetPerformer>) {
  const htmlData = [];
  let lastDayString = undefined;

  for (const slot of slots) {

    const { start, dayString, fullName } = slotStrings(slot);
    if (lastDayString !== dayString) {
      lastDayString = dayString;
      htmlData.push(<h3 className="day-title">{dayString} {farDateWarning(start)}</h3>);
    }

    const warn = slot.performer !== undefined
        && slot.not_selected_users.map(u => u._id).includes(slot.performer);

    htmlData.push(<label key={slot._id} className="slot">
        <div className="slot-inner-div">
            {fullName}
            {warn && <div className="warn" title="Deze persoon heeft niet aangeduit dat ze konden op deze shift.">⚠️</div>}
        </div>
        <select
            onChange={event => {
                event.preventDefault();
                let performer = undefined;
                if (event.target.value !== "") {
                    performer = event.target.value as Id<"users">;
                }

                void setPerformer({
                    slot: slot._id,
                    performer,
                });
            } }
            value={slot.performer ?? ""}
        >
            <option value="" aria-label="Niemand"></option>
            <option disabled>-- kunnen --</option>
            {...slot.selected_users.map(u => userToOption(u))}
            <option disabled>-- kunnen NIET --</option>
            {...slot.not_selected_users.map(u => userToOption(u))}
        </select>
    </label>);
  }
  return htmlData;
}

function AdminSetPerformerTable(slots: SlotWithSelected[], users: Doc<"users">[], setPerformer: ReactMutation<typeof api.schedule.slotsSetPerformer>) {
  const rows = [];
  let lastDayString = undefined;

  users.sort((a, b) => +a.assisted - +b.assisted)

  for (const slot of slots) {

    const { start, dayString, fullName } = slotStrings(slot);
    if (lastDayString !== dayString) {
      lastDayString = dayString;
      rows.push(<tr>
        <th className="day-title" scope="col">{dayString} {farDateWarning(start)}</th>
        {...users.map(u => 
          <th className="name-header" scope="col" key={u._id}>{u.name}</th>
        )}
      </tr>);
    }

    const warn = slot.performer !== undefined
        && slot.not_selected_users.map(u => u._id).includes(slot.performer);

    rows.push(<tr key={slot._id} className="">
        <th className="slot-inner-div" scope="row">
            {fullName}
            {warn && <div className="warn" title="Deze persoon heeft niet aangeduit dat ze konden op deze shift.">⚠️</div>}
        </th>
        {...users.map(u => {
          const selected = slot.selected_users.find(s => s._id === u._id) !== undefined;
          const performer = slot.performer === u._id;
          return <td
            key={u._id}
            className={
              "cell-performer" +
              (performer ? " cell-selected" : "")
            }
            onClick={_ => {
              void setPerformer({performer: performer ? undefined : u._id, slot:slot._id})
            }}
            onKeyDown={e => {
              if (e.code === "Enter") {
                e.preventDefault();
                void setPerformer({performer: performer ? undefined : u._id, slot:slot._id})
              }
            }}
            tabIndex={0}
            role="button"
            aria-label={performer ? "geselecteerd" : (selected ? "kan" : "kan niet")}
          ><span aria-hidden="true">{selected ? "●" : ""}</span></td>;
        })}
    </tr>);
  }
  return (<table className="table-fill-container">
    <tbody>
      {...rows}
    </tbody>
  </table>);
}

function AdminSetPerformer() {
  const [tableLayout, setTableLayout] = useLocalStorageState("perma-admin-table-layout", {
    defaultValue: false,
  });

  const publishUpcoming = useMutation(api.schedule.publishUpcoming);
  const autoSetPerformerUpcoming= useMutation(api.schedule.autoSetPerformerUpcoming);
  const setPerformer = useMutation(api.schedule.slotsSetPerformer)
    .withOptimisticUpdate((local_store, args) => {
      const slots = local_store.getQuery(api.schedule.upcomingSlotsWithSelected)?.slice();
      if (slots === undefined) {
        return;
      }
      const idx = slots.findIndex(s => s._id === args.slot);
      if (idx < 0) {
        return;
      }
      const slot = structuredClone(slots[idx]);
      slot.performer = args.performer;
      slots[idx] = slot;
      local_store.setQuery(api.schedule.upcomingSlotsWithSelected, {}, slots);
    });

  const [disablePublish, setDisablePublish] = useState(false);

  const slots = useQuery(api.schedule.upcomingSlotsWithSelected);
  const counts = useQuery(api.schedule.countsTable);
  const prevCounts = useQuery(api.schedule.countsTablePrevWeek);
  const users = useQuery(api.usersAndGroups.users);
  const waitingOnSelection = useQuery(api.schedule.waitingOnSelection);
  if (slots === undefined || counts === undefined || prevCounts === undefined || users === undefined || waitingOnSelection === undefined) {
    return <Loading />;
  }
  const currentCounts = structuredClone(counts);
  for (const t of currentCounts.types) {
    for (const u of Object.keys(t.counts)) {
      t.counts[u as Id<"users">] = 0;
    }
    t.sum = 0;
  }

  for (const slot of slots) {
    const countIdx = currentCounts.types.findIndex(t => t._id === slot.type);
    if (countIdx >= 0 && slot.performer !== undefined) {
      currentCounts.types[countIdx].counts[slot.performer] = (currentCounts.types[countIdx].counts[slot.performer] ?? 0) + 1;
      if (!(currentCounts.users.find(u => u._id === slot.performer)?.assisted ?? true)) {
        currentCounts.types[countIdx].sum += 1;
      }
    }
  }

  let scheduleData = <div>Er zijn nog geen shiften gemaakt. Gebruik "shifts bewerken" hierboven om er toe te voegen</div>;
  if (slots.length > 0) {
    if (tableLayout) {
      scheduleData = (<>
        <div className="table-holder">
          {AdminSetPerformerTable(slots, users, setPerformer)}
        </div>
        <br/>
      </>);
    } else {
      scheduleData = (<>
        <div className="schedule-container">
          {...AdminSetPerformerList(slots, setPerformer)}
        </div>
        <hr/>
      </>);
    }
  }
  const htmlNotes = [];
  for (const user of users) {
    if (user.note) {
      htmlNotes.push(<li className="note-list-item">
        <h3>{user.name}</h3>
        <p className="user-note">{user.note}</p>
      </li>);
    }
  }

  const editPlane = <>
    <p>
      Maak hier het volgende schema. Kies zelf personen voor elke shift of gebruik één van de
      AutoFill™ knoppen hieronder om automatisch de personen die kunnen en de minste shifts hebben
      te kiezen.
    </p>
    <br />
    <p>
      De selectie wordt automatisch opgeslagen en gedeeld met de andere perma
      verantwoordelijken. Gebruik de "publiceer" knop vanonder om het schema te delen met de
      rest van het kot.
    </p>
    <br />
    <div className="admin-bulk-edit-buttons">
      <button onClick={_ => void autoSetPerformerUpcoming({
        replace: true,
      })}>AutoFill™ (alles)</button>
      <button onClick={_ => void autoSetPerformerUpcoming({
        replace: false,
      })}>AutoFill™ (enkel lege)</button>
      <button onClick={_ => setTableLayout(!tableLayout)}>{tableLayout ? "Lijst layout" : "Tabel layout"}</button>
    </div>
    {scheduleData}
    <button
      onClick={_ => {
        setDisablePublish(true);
        void publishUpcoming({now: DateTime.now().toISO()})}
      }
      id="publish"
      disabled={disablePublish}
    >
      Publiceer
    </button>
  </>;

  const waitingOnHtml = (waitingOnSelection.length > 0) ? (
    <div className="waiting-on">
      {waitingOnSelection.length === 1 ?
        (<>{waitingOnSelection.map(u => u.name).join(", ")} moet nog invullen.</>) :
        (<>{waitingOnSelection.map(u => u.name).join(", ")} moeten nog invullen.</>)
      }
    </div>
  ) : <></>;

  if (tableLayout) {   
    return (
      <div className="main-layout">
        {waitingOnHtml}
        <div>
          <div>
            {editPlane}
          </div>
              <hr/>
          <div className="columns-layout">
            {htmlNotes.length > 0 && (<div>
              <h2>Opmerkingen</h2>
              <ul>
                {...htmlNotes}
              </ul>
            </div>)}
            <div className="table-column">
              <h2>Overzicht deze week <span className="table-extra-data">(vorige week)</span></h2>
              <CountsTable data={currentCounts} extraData={prevCounts}/>
            </div>
            <div className="table-column">
              <h2>Overzicht</h2>
              <CountsTable data={counts}/>
            </div>
          </div>
        </div>
      </div>
    );
  } else {
    return (
      <div className="main-layout">
        {waitingOnHtml}
        <div className="columns-layout">
          <div className="small-colum">
            {editPlane}
          </div>
          <div className="table-column">
            <div>
              {htmlNotes.length > 0 && (<div>
                <h2>Opmerkingen</h2>
                <ul>
                  {...htmlNotes}
                </ul>
                <br/>
                <hr/>
              </div>)}
              <div>
                <h2>Overzicht deze week <span className="table-extra-data">(vorige week)</span></h2>
                <CountsTable data={currentCounts} extraData={prevCounts}/>
                <hr/>
                <h2>Overzicht</h2>
                <CountsTable data={counts}/>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

}

function AdminEditUsers() {
  const addUser = useMutation(api.usersAndGroups.addUser);
  const updateUser = useMutation(api.usersAndGroups.updateUser);
  const updateUserPassword = useMutation(api.usersAndGroups.updateUserPassword);
  const updateUserName = useMutation(api.usersAndGroups.updateUserName);
  const deleteUser = useMutation(api.usersAndGroups.deleteUser);

  const selfUser = useQuery(api.usersAndGroups.user);
  const users = useQuery(api.usersAndGroups.users);
  if (selfUser === undefined || users === undefined) {
    return <Loading />;
  }

  const htmlData = [];
  for (const user of users) {
    htmlData.push(<div key={user._id} className="edit-row">
      <input
        onBlur={e => void updateUserName({
          user: user._id,
          name: e.target.value,
        })}
        type="text"
        defaultValue={user.name}
      />
      <label>
        Omkaderde: 
        <input
          type="checkbox"
          onChange={e => void updateUser({
            user: user._id,
            data: {assisted: e.target.checked},
          })}
          checked={user.assisted}
        />
      </label>
      <label>
        Admin: 
        <input
          type="checkbox"
          onChange={e => void updateUser({
            user: user._id,
            data: {admin: e.target.checked},
          })}
          disabled={user._id == selfUser._id}
          checked={user.admin}
        />
      </label>
      <button onClick={_ => {
        const password = window.prompt(`Nieuw password voor ${user.name}`);
        if (password !== null) {
          void updateUserPassword({password, user: user._id});
        }
      }}>verander password</button>
      {user._id == selfUser._id ? <div></div> : <button
        onClick={_ => {
          const response = window.prompt("Type \"verwijder " + user.name + "\" om de acount van " + user.name + " te verwijderen.");
          if (response === "verwijder " + user.name) {
            void deleteUser({user: user._id})
          }
        }}
      >verwijder</button>}
    </div>);
  }

  return (
    <div className="main-layout columns-layout">
      <div className="small-colum">
        <div className="edit-list">
          {...htmlData}
        </div>
        <br/>
        <hr/>
        <form
          className="edit-row"
          onSubmit={(e) => {
            e.preventDefault();
            const formData = new FormData(e.target as HTMLFormElement);
            const name = formData.get("name") as string;
            const password = formData.get("password") as string;
            if (name !== null && password !== null) {
              void addUser({name , password })
            }
            (e.target as HTMLFormElement).reset()
          }}
        >
          <input type="text" name="name" required placeholder="Naam" />
          <input type="text" name="password" required placeholder="Password" />
          <button type="submit">Voeg kot genoot toe</button>
        </form>
      </div>
    </div>
  );
}

function AdminEditEvents() {
  const addEvent = useMutation(api.events.addEvent);
  const deleteEvent = useMutation(api.events.deleteEvent);
  const updateEvent = useMutation(api.events.updateEvent).withOptimisticUpdate((local_store, args) => {
    const events = local_store.getQuery(api.events.events, {})?.slice();
    if (events === undefined) {
      return;
    }
    const idx = events.findIndex(s => s._id == args.event);
    if (idx < 0) {
      return;
    }
    const event = structuredClone(events[idx]);
    if (args.data.name !== undefined) {
      event.name = args.data.name;
    }
    if (args.data.start !== undefined) {
      event.start = args.data.start;
    }
    if (args.data.description !== undefined) {
      event.description = args.data.description;
    }
    if (args.data.type !== undefined) {
      event.type = args.data.type;
    }
    events[idx] = event;
    local_store.setQuery(api.events.events, {state: "upcoming+hidden"}, events);
  });

  const events = useQuery(api.events.events);
  const types = useQuery(api.events.eventTypes);
  if (events === undefined || types === undefined) {
    return <Loading />;
  }

  const htmlData = [];
  for (const event of events) {
    htmlData.push(<div key={event._id}>
      <div className="edit-row">
        <input
          onBlur={e => void updateEvent({
            event: event._id,
            data: {
              name: e.target.value,
            }
          })}
          type="text"
          defaultValue={event.name}
        />
        <label>
          Event soort: 
          <select
            onChange={(e) => {
              const type = e.target.value === "" ? null : e.target.value as Id<"eventType">;
              updateEvent({
                event: event._id,
                data: {type}
              });
            }}
            value={event.type ?? ""}
          >
            <option value="" aria-label="Onzichtbaar">Onzichtbaar</option>
            {...types.map(t => <option value={t._id}>{t.name}</option>)}
          </select>
        </label>
        <label>
          Start: 
          <input
            type="datetime-local"
            onChange={e => {
              e.preventDefault();
              if (e.nativeEvent.type !== "input") {
                return;
              }
              updateEvent({
                event: event._id,
                data: {start: DateTime.fromISO(e.target.value).toUTC().toISO() as string},
              });
            }}
            value={DateTime.fromISO(event.start).toLocal().toISO({includeOffset: false}) as string}
          />
        </label>
        <button
          onClick={_ => {
            const ok = window.confirm("Ben je zeker dat je het event \"" + event.name + "\" wilt verwijderen?");
            if (ok === true) {
              void deleteEvent({event: event._id})
            }
          }}
        >verwijder</button>
      </div>
      <label>
        Beschrijving: 
        <br />
        <textarea
          className="notes"
          rows={5}
          defaultValue={event.description}
          onBlur={e => void updateEvent({event: event._id, data: {description: e.target.value}})}
          placeholder="..."
        >
        </textarea>
      </label>
    </div>);
  }

  return (
    <div className="main-layout columns-layout">
      <div className="small-colum">
        <div className="edit-list">
          {...htmlData}
        </div>
        <br/>
        <hr/>
        <h2>Evenement toevoegen</h2>
        <form
          className="edit-row"
          onSubmit={(e) => {
            e.preventDefault();
            const formData = new FormData(e.target as HTMLFormElement);
            const name = formData.get("name") as string;
            const start = formData.get("start") as string;
            if (name !== null && start !== null) {
              void addEvent({name , start })
            }
            (e.target as HTMLFormElement).reset()
          }}
        >
          <input type="text" name="name" required placeholder="Evenement naam" />
          <input type="datetime-local" name="start"/>
          <button type="submit">Niew evenement</button>
        </form>
        <hr />
        <h2>Evenement soorten</h2>
        <AdminEditEventTypes />
      </div>
    </div>
  );
}

function AdminEditEventTypes() {
  const addType = useMutation(api.events.addEventTypes);
  const updateType = useMutation(api.events.updateEventTypes);
  const deleteType = useMutation(api.events.deleteEventTypes);

  const types = useQuery(api.events.eventTypes, {});
  if (types === undefined) {
    return <Loading />;
  }

  const htmlData = [];
  for (const type of types) {
    htmlData.push(<div key={type._id}>
      <input type="text" onBlur={e => void updateType({
          name: e.target.value,
          eventType: type._id,
      })} defaultValue={type.name} />
      <span> </span>
      <button onClick={_ => {
        const ok = window.confirm("Ben je zeker dat je het evenement soort \"" + type.name + "\" wilt verwijderen?");
        if (ok === true) {
          void deleteType({eventType: type._id})
        }
      }}>verwijder</button>
    </div>);
  }

  return (<>
    <br/>
    <div className="edit-list">{...htmlData}</div>
    <br/>
    <button onClick={_ => void addType()}>Voeg event soort toe</button>
  </>);
}

function Admin() {
  return (
    <div>
      <nav>
        <NavLink to="/admin" end>Schema</NavLink>
        <NavLink to="/admin/slots" end>Shifts bewerken</NavLink>
        <NavLink to="/admin/events" end>Evenementen</NavLink>
        <NavLink to="/admin/users" end>Kot genoten</NavLink>
      </nav>
      <br/>
      <Outlet />
    </div>
  );
}

function FillIn() {
  const setSelectedSlot = useMutation(api.schedule.setSelectedSlot).withOptimisticUpdate((local_store, args) => {
    const currentSelected = local_store.getQuery(api.schedule.selectedSlots, {});
    if (currentSelected === undefined) {
      return;
    }

    let newSelected;
    if (!args.selected) {
      newSelected = currentSelected.filter(s => s !== args.slot);
    } else {
      newSelected = currentSelected.slice();
      newSelected.push(args.slot);
    }
    local_store.setQuery(api.schedule.selectedSlots, {}, newSelected);
  });
  const setNote = useMutation(api.schedule.setNote).withOptimisticUpdate((local_store, args) => {
    local_store.setQuery(api.schedule.note, {}, args.note);
  });

  const slots = useQuery(api.schedule.slots, {state: "upcoming"});
  const selectedSlots = useQuery(api.schedule.selectedSlots, {});
  const counts = useQuery(api.schedule.countsTable);
  const note = useQuery(api.schedule.note);
  if (slots === undefined || selectedSlots == undefined || counts == undefined || note === undefined) {
    return <Loading />;
  }
  if (slots.length === 0) {
    return <h3>Er is geen perma nodig op dit moment</h3>;
  }

  const htmlData = [];
  let lastDayString = undefined;

  let filledIn = note !== null;
  for (const slot of slots) {
    const { start, dayString, fullName } = slotStrings(slot);

    if (lastDayString !== dayString) {
      htmlData.push(<h3 className="day-title">{dayString} {farDateWarning(start)}</h3>);

      lastDayString = dayString;
    }

    const checked = selectedSlots.includes(slot._id);
    filledIn ||= checked;

    htmlData.push(<label key={slot._id} className="slot fill-in-slot">
        {fullName}
        <input type="checkbox" checked={checked} onChange={event => {
          event.preventDefault();
          void setSelectedSlot({
            slot: slot._id,
            selected: event.target.checked,
          })
        }}/>
    </label>);
  }

  return (<div className="columns-layout main-layout">
    <div className="small-colum">
      <p>
        Gelieve alle momenten aan te duiden wanneer je permanentie kan opnemen. Jou selectie zal
        automatish worden opgeslagen.
      </p>
        <br/>
      <div className="schedule-container">
       {...htmlData}
      </div>
      {filledIn && <>
        <hr/>
        <p>
          Bedankt voor het invullen, uw keuze is opgeslagen!
        </p>
      </>}
    </div>
    <div className="table-column">
      <div className="sticky">
        <h2>Opmerkingen</h2>
        <label>
          Opmerkingen voor de perma verantwoordelijken? Zet ze hier!
          <br />
          <textarea
            className="notes"
            rows={5}
            defaultValue={note ?? undefined}
            onBlur={e => void setNote({note: e.target.value})}
            placeholder="..."
          >
          </textarea>
        </label>
        <br />
        <br />
        <h2>Overzicht</h2>
        <CountsTable data={counts}/>
      </div>
    </div>
  </div>);
}
