flowchart TD
  Intent[User intent expressed] --> find_pros[Invoke find_pros tool]
  find_pros --> Results[Display provider cards]
  Results --> SelectProvider[User selects provider]
  SelectProvider --> fetch_timeslots[Invoke fetch_timeslots tool]
  fetch_timeslots --> DisplaySlots[Show available slots]
  DisplaySlots --> SelectSlot[User picks a slot]
  SelectSlot --> capture_lead[Invoke capture_lead tool]
  capture_lead --> create_appointment[Invoke create_appointment tool]
  create_appointment --> Decision{Provider confirms in time}
  Decision -->|Confirmed| Confirmation[Show confirmation message]
  Confirmation --> Reminders[Send automated email and SMS reminders]
  Decision -->|Declined or timeout| BackupOffer[Offer backup provider]
  BackupOffer --> BackupBooking[Invoke create_appointment tool for backup]
  BackupBooking --> DecisionBackup{Backup confirms in time}
  DecisionBackup -->|Confirmed| Confirmation
  DecisionBackup -->|Declined or timeout| Failure[Show failure or retry message]