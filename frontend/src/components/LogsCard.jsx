/**
 * LogsCard — opens the history card grid from the main menu.
 */

import { Card } from "./Card";

/**
 * @param {Object} props
 * @param {string} props.name
 * @param {Function} props.onClick
 * @param {Function} [props.onLongPress]
 */
export function LogsCard({ name, onClick, onLongPress }) {
  const icon = <i className="fas fa-chart-line" aria-hidden />;

  return (
    <Card
      name={name}
      icon={icon}
      buttonState="off"
      iconState="active"
      onClick={onClick}
      onLongPress={onLongPress}
    />
  );
}
