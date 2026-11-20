import { useEffect } from "react";

/** As installed: single feed cable at the top, cable bundle at the bottom. */
const FUSE_ROWS = [
  {
    left: { name: "Audio", amps: 5 },
    right: { name: "Diesel heater", amps: 15 },
  },
  {
    left: { name: "Water pump", amps: 10 },
    right: { name: "Fans", amps: 10 },
  },
  {
    left: { name: "Floor heating", amps: 20 },
    right: { name: "Fridge", amps: 10 },
  },
  {
    left: { name: "Lighting", amps: 10 },
    right: { name: "USB sockets", amps: 10 },
  },
  {
    left: { name: "Table", amps: 10 },
    right: { name: "Free", amps: null },
  },
  {
    left: { name: "Electronics", amps: 5 },
    right: { name: "Gas sensor", amps: 5 },
  },
];

function FuseBlade({ fuse }) {
  const tone = fuse.amps == null ? "empty" : fuse.amps;

  return (
    <div className={`fuse-blade fuse-blade--${tone}`}>
      <span className="fuse-blade__name">{fuse.name}</span>
      {fuse.amps != null ? (
        <span className="fuse-blade__amps">{fuse.amps}A</span>
      ) : null}
    </div>
  );
}

const RELAY_BOARDS = [
  {
    title: "Relay block 1",
    relays: [
      { channel: 8, name: "Table down" },
      { channel: 7, name: "Table up" },
      { channel: 6, name: "Lighting power" },
      { channel: 5, name: "Floor lights" },
      { channel: 4, name: "Podium heat" },
      { channel: 3, name: "Bathroom heat" },
      { channel: 2, name: "Central 2" },
      { channel: 1, name: "Central 1" },
    ],
  },
  {
    title: "Relay block 2",
    relays: [
      { channel: 8, name: "Water pump" },
      { channel: 7, name: "Audio" },
      { channel: 6, name: "Fridge" },
      { channel: 5, name: "WC fan" },
      { channel: 4, name: "Inverter" },
      { channel: 3, name: "Free" },
      { channel: 2, name: "Free" },
      { channel: 1, name: "Free" },
    ],
  },
];

function RelayBoard({ board }) {
  return (
    <section className="schematic schematic--relays">
      <h3 className="schematic__title">{board.title}</h3>
      <div className="relay-board">
        <div className="relay-board__channels">
          {board.relays.map((relay) => (
            <div
              className={`relay-channel${
                relay.name === "Free" ? " relay-channel--free" : ""
              }`}
              key={relay.channel}
            >
              <span className="relay-channel__index">{relay.channel}</span>
              <span className="relay-channel__name">{relay.name}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeedStud({ cables, end }) {
  const stubs = (
    <span className="fuse-stud__cables">
      {Array.from({ length: cables }, (_, index) => (
        <span className="fuse-stud__cable" key={index} />
      ))}
    </span>
  );
  const lug = <span className="fuse-stud__lug" />;

  return (
    <div className={`fuse-stud fuse-stud--${end}`}>
      {end === "top" ? stubs : lug}
      {end === "top" ? lug : stubs}
    </div>
  );
}

export function FusePanelScreen({ onClose }) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  return (
    <div className="help-screen" role="dialog" aria-label="Schematics">
      <div className="help-screen__header">
        <h2 className="help-screen__title">Schematics</h2>
        <button
          type="button"
          className="modal-close-button"
          onClick={onClose}
          aria-label="Close"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
      <div className="help-screen__body help-screen__body--schematics">
        <section className="schematic schematic--fuses">
          <h3 className="schematic__title">Fuses</h3>
          <div className="fuse-board">
            <FeedStud cables={1} end="top" />
            <div className="fuse-board__rows">
              {FUSE_ROWS.map((row) => (
                <div className="fuse-board__row" key={row.left.name}>
                  <FuseBlade fuse={row.left} />
                  <span className="fuse-board__led" />
                  <FuseBlade fuse={row.right} />
                </div>
              ))}
            </div>
            <FeedStud cables={3} end="bottom" />
          </div>
        </section>
        {RELAY_BOARDS.map((board) => (
          <RelayBoard board={board} key={board.title} />
        ))}
      </div>
    </div>
  );
}
