export const SLOT_MINUTES = 15;
export const SLOTS_PER_DAY = 96;

export const timeToSlot = (timeStr) => {
  // Expected format "HH:MM AM/PM" or "HH:MM"
  let hours, minutes;
  
  if (timeStr.includes('AM') || timeStr.includes('PM')) {
    const [time, modifier] = timeStr.split(' ');
    [hours, minutes] = time.split(':').map(Number);
    if (hours === 12) {
      hours = modifier === 'AM' ? 0 : 12;
    } else if (modifier === 'PM') {
      hours += 12;
    }
  } else {
    [hours, minutes] = timeStr.split(':').map(Number);
  }

  return Math.floor((hours * 60 + minutes) / SLOT_MINUTES);
};

export const slotToTime = (slot) => {
  const dailySlot = slot % SLOTS_PER_DAY;
  const totalMinutes = dailySlot * SLOT_MINUTES;
  let hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const modifier = hours >= 12 ? 'PM' : 'AM';
  
  let displayHours = hours % 12;
  if (displayHours === 0) displayHours = 12;
  
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${modifier}`;
};
