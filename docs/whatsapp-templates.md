# WhatsApp templates to submit to Meta

<!-- Made from src/lib/whatsapp-templates.ts by `npm run templates:doc`. Do not edit by hand: a test fails if this file and the code differ. -->

Pahar Safar sends one WhatsApp template per event, 47 in all. Each one must be approved by Meta before it can be sent. Until a template is approved, sends of that event fail and are recorded as failed on the notification; the email and the bell in the app still work.

## How to submit one

1. Open WhatsApp Manager (business.facebook.com → WhatsApp accounts → Manage templates) and click **Create template**.
2. Category: **Utility**. Type: **Default**.
3. Name: copy the name below exactly (small letters and underscores).
4. Languages: add **English** and **Urdu**. Paste the English body under English and the Roman Urdu body under Urdu.
5. Leave the header, footer and buttons empty.
6. Under each body, Meta asks for a sample of every variable. Use the samples listed below.
7. Submit. Approval usually takes from a few minutes to a day.

Then choose which language is sent with `WHATSAPP_LANGUAGE` in hPanel: `en` (the default) or `ur`.

Meta can reject Roman Urdu (Urdu written in English letters) under the Urdu language. If it does, keep the English version, leave `WHATSAPP_LANGUAGE` unset, and resubmit the Urdu version later if you want it.

If you change a text after approval, submit it again and wait for the new approval before releasing the change.

## The templates

### pahar_booking_requested

Category: Utility

**English**

```text
New booking request from {{1}} for "{{2}}". Open {{3}} to accept or decline it.
```

**Urdu (Roman Urdu)**

```text
Nayi booking request: {{1}} ne "{{2}}" ke liye booking request bheji hai. Accept ya decline karne ke liye {{3}} kholein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: Stone guest house in Karimabad
- {{3}}: https://paharsafar.com/bookings

### pahar_booking_accepted

Category: Utility

**English**

```text
Your booking for "{{1}}" was accepted. See the details at {{2}} before you travel.
```

**Urdu (Roman Urdu)**

```text
Aap ki "{{1}}" ki booking accept ho gayi hai. Safar se pehle tafseel {{2}} par dekhein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: https://paharsafar.com/bookings

### pahar_booking_declined

Category: Utility

**English**

```text
Your booking request for "{{1}}" was declined. You can find other options at {{2}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Aap ki "{{1}}" ki booking request decline ho gayi hai. Doosre options {{2}} par dekhein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: https://paharsafar.com/bookings

### pahar_booking_cancelled_by_vendor

Category: Utility

**English**

```text
The vendor cancelled your booking for "{{1}}". See the details at {{2}} and choose another option.
```

**Urdu (Roman Urdu)**

```text
Vendor ne aap ki "{{1}}" ki booking cancel kar di hai. Tafseel {{2}} par dekhein aur koi aur option chunein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: https://paharsafar.com/bookings

### pahar_booking_cancelled_by_tourist

Category: Utility

**English**

```text
Booking cancelled: {{1}} cancelled their booking for "{{2}}". See the details at {{3}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Booking cancel: {{1}} ne "{{2}}" ki booking cancel kar di hai. Tafseel {{3}} par dekhein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: Stone guest house in Karimabad
- {{3}}: https://paharsafar.com/bookings

### pahar_booking_completed

Category: Utility

**English**

```text
Your trip with "{{1}}" is complete. Please leave a review at {{2}} to help other travellers.
```

**Urdu (Roman Urdu)**

```text
Aap ka "{{1}}" ke saath safar mukammal ho gaya. Doosre musafiron ki madad ke liye {{2}} par review dein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: https://paharsafar.com/bookings

### pahar_booking_done_by_vendor

Category: Utility

**English**

```text
Your trip with "{{1}}" was marked as done. Please confirm it at {{2}}, then leave a review.
```

**Urdu (Roman Urdu)**

```text
Aap ka "{{1}}" wala safar mukammal mark kiya gaya hai. {{2}} par confirm karein, phir review dein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: https://paharsafar.com/bookings

### pahar_booking_confirmed_by_tourist

Category: Utility

**English**

```text
Trip completed: {{1}} confirmed the trip with "{{2}}" was completed. See the booking at {{3}} for details.
```

**Urdu (Roman Urdu)**

```text
Safar mukammal: {{1}} ne "{{2}}" ke saath safar mukammal hone ki tasdeeq kar di. Tafseel ke liye {{3}} dekhein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: Stone guest house in Karimabad
- {{3}}: https://paharsafar.com/bookings

### pahar_review_received

Category: Utility

**English**

```text
New review: {{1}} gave {{2}} stars to "{{3}}". Read it at {{4}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Naya review: {{1}} ne {{2}} star diye, listing "{{3}}". Parhne ke liye {{4}} kholein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: 5
- {{3}}: Stone guest house in Karimabad
- {{4}}: https://paharsafar.com/bookings

### pahar_listing_approved

Category: Utility

**English**

```text
Good news: your listing "{{1}}" is now live. See it at {{2}} and share it with travellers.
```

**Urdu (Roman Urdu)**

```text
Khushkhabri: aap ki listing "{{1}}" ab live hai. Isay {{2}} par dekhein aur musafiron se share karein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: https://paharsafar.com/bookings

### pahar_listing_rejected

Category: Utility

**English**

```text
Your listing "{{1}}" needs changes before it can go live: {{2}}. Edit it at {{3}} and send it again.
```

**Urdu (Roman Urdu)**

```text
Aap ki listing "{{1}}" live hone se pehle tabdeeli chahti hai: {{2}}. {{3}} par edit kar ke dobara bhejein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: The photos do not match the rooms
- {{3}}: https://paharsafar.com/bookings

### pahar_vendor_approved

Category: Utility

**English**

```text
Your vendor account on Pahar Safar has been verified. Open {{1}} to add your listings.
```

**Urdu (Roman Urdu)**

```text
Aap ka Pahar Safar vendor account verify ho gaya hai. Listings add karne ke liye {{1}} kholein.
```

Samples:

- {{1}}: https://paharsafar.com/bookings

### pahar_vendor_rejected

Category: Utility

**English**

```text
Your vendor account was not approved: {{1}}. See what to change at {{2}} and try again.
```

**Urdu (Roman Urdu)**

```text
Aap ka vendor account approve nahin hua: {{1}}. {{2}} par dekhein kya badalna hai aur dobara koshish karein.
```

Samples:

- {{1}}: The photos do not match the rooms
- {{2}}: https://paharsafar.com/bookings

### pahar_approval_needed

Category: Utility

**English**

```text
Listing waiting for approval: "{{1}}". Review it at {{2}} in the admin area.
```

**Urdu (Roman Urdu)**

```text
Listing approval ka intezar kar rahi hai: "{{1}}". Admin mein {{2}} par review karein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: https://paharsafar.com/bookings

### pahar_trip_request_new

Category: Utility

**English**

```text
New trip request: {{1}}. Send your offer at {{2}} before it closes.
```

**Urdu (Roman Urdu)**

```text
Nayi trip request: {{1}}. Band hone se pehle {{2}} par apni offer bhejein.
```

Samples:

- {{1}}: Hunza, 12 to 15 March, 2 people
- {{2}}: https://paharsafar.com/bookings

### pahar_offer_received

Category: Utility

**English**

```text
New offer: {{1}} offered {{2}} for your trip {{3}}. Compare the offers at {{4}} before you book.
```

**Urdu (Roman Urdu)**

```text
Nayi offer: {{1}} ne {{2}} ki offer bheji hai, trip: {{3}}. Book karne se pehle {{4}} par offers compare karein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: Rs 45,000
- {{3}}: Hunza, 12 to 15 March, 2 people
- {{4}}: https://paharsafar.com/bookings

### pahar_offer_updated

Category: Utility

**English**

```text
Offer changed: {{1}} changed their offer to {{2}} for your trip {{3}}. See it at {{4}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Offer tabdeel: {{1}} ne apni offer {{2}} kar di hai, trip: {{3}}. {{4}} par dekhein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: Rs 45,000
- {{3}}: Hunza, 12 to 15 March, 2 people
- {{4}}: https://paharsafar.com/bookings

### pahar_offer_accepted

Category: Utility

**English**

```text
Your offer for {{1}} was accepted and the booking is confirmed. See the booking at {{2}} to get ready.
```

**Urdu (Roman Urdu)**

```text
Aap ki offer {{1}} ke liye accept ho gayi aur booking confirm hai. Tayyari ke liye {{2}} par booking dekhein.
```

Samples:

- {{1}}: Hunza, 12 to 15 March, 2 people
- {{2}}: https://paharsafar.com/bookings

### pahar_offer_not_chosen

Category: Utility

**English**

```text
The traveller chose another offer for {{1}}. Find new trip requests at {{2}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Musafir ne {{1}} ke liye koi aur offer chun li. Nayi trip requests {{2}} par dekhein.
```

Samples:

- {{1}}: Hunza, 12 to 15 March, 2 people
- {{2}}: https://paharsafar.com/bookings

### pahar_request_question

Category: Utility

**English**

```text
A vendor asked a question about your trip {{1}}. Answer it at {{2}} so they can send a price.
```

**Urdu (Roman Urdu)**

```text
Ek vendor ne aap ki trip {{1}} ke baare mein sawal poocha hai. {{2}} par jawab dein taake woh qeemat bhej sakein.
```

Samples:

- {{1}}: Hunza, 12 to 15 March, 2 people
- {{2}}: https://paharsafar.com/bookings

### pahar_question_answered

Category: Utility

**English**

```text
The traveller answered your question about {{1}}. Read the answer at {{2}} and send your offer.
```

**Urdu (Roman Urdu)**

```text
Musafir ne {{1}} ke baare mein aap ke sawal ka jawab de diya. {{2}} par jawab parhein aur offer bhejein.
```

Samples:

- {{1}}: Hunza, 12 to 15 March, 2 people
- {{2}}: https://paharsafar.com/bookings

### pahar_kyc_submitted

Category: Utility

**English**

```text
Identity check waiting: {{1}} sent documents for review. Review them at {{2}} in the admin area.
```

**Urdu (Roman Urdu)**

```text
Shanakht ki jaanch: {{1}} ne documents review ke liye bheje hain. Admin mein {{2}} par dekhein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: https://paharsafar.com/bookings

### pahar_kyc_approved

Category: Utility

**English**

```text
Your identity check on Pahar Safar is approved. Open {{1}} to continue.
```

**Urdu (Roman Urdu)**

```text
Pahar Safar par aap ki shanakht ki jaanch approve ho gayi hai. Aage barhne ke liye {{1}} kholein.
```

Samples:

- {{1}}: https://paharsafar.com/bookings

### pahar_kyc_rejected

Category: Utility

**English**

```text
Your identity check was not approved: {{1}}. Send new documents at {{2}} to try again.
```

**Urdu (Roman Urdu)**

```text
Aap ki shanakht ki jaanch approve nahin hui: {{1}}. Dobara koshish ke liye {{2}} par naye documents bhejein.
```

Samples:

- {{1}}: The photos do not match the rooms
- {{2}}: https://paharsafar.com/bookings

### pahar_team_invite

Category: Utility

**English**

```text
Team request: {{1}} wants to add you to their team. Accept or decline at {{2}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Team request: {{1}} aap ko apni team mein shamil karna chahte hain. {{2}} par accept ya decline karein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: https://paharsafar.com/bookings

### pahar_team_request

Category: Utility

**English**

```text
Team request: {{1}} asked to join your team. Accept or decline at {{2}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Team request: {{1}} aap ki team mein shamil hona chahte hain. {{2}} par accept ya decline karein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: https://paharsafar.com/bookings

### pahar_team_accepted

Category: Utility

**English**

```text
Team update: {{1}} accepted your team request. See your team at {{2}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Team update: {{1}} ne aap ki team request accept kar li hai. Apni team {{2}} par dekhein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: https://paharsafar.com/bookings

### pahar_password_changed

Category: Utility

**English**

```text
Your Pahar Safar password was changed. If this was not you, reset it at {{1}} now and contact support.
```

**Urdu (Roman Urdu)**

```text
Aap ka Pahar Safar password badal diya gaya hai. Agar yeh aap ne nahin kiya to foran {{1}} par reset karein aur support se rabta karein.
```

Samples:

- {{1}}: https://paharsafar.com/bookings

### pahar_role_changed

Category: Utility

**English**

```text
Your Pahar Safar account role is now {{1}}. Sign in at {{2}} to see what changed.
```

**Urdu (Roman Urdu)**

```text
Aap ke Pahar Safar account ka role ab {{1}} hai. Tabdeeli dekhne ke liye {{2}} par sign in karein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: https://paharsafar.com/bookings

### pahar_booking_cancelled_by_admin

Category: Utility

**English**

```text
Pahar Safar cancelled the booking for "{{1}}": {{2}}. See the details at {{3}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Pahar Safar ne "{{1}}" ki booking cancel kar di hai: {{2}}. Tafseel {{3}} par dekhein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: The photos do not match the rooms
- {{3}}: https://paharsafar.com/bookings

### pahar_dispute_received

Category: Utility

**English**

```text
We received your report about "{{1}}". Pahar Safar will look into it and contact you. Follow it at {{2}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Humein "{{1}}" ke baare mein aap ki shikayat mil gayi hai. Pahar Safar jaanch kar ke aap se rabta karega. {{2}} par dekhte rahein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: https://paharsafar.com/bookings

### pahar_dispute_opened_vendor

Category: Utility

**English**

```text
The traveller reported a problem with the trip on "{{1}}". Pahar Safar will look into it, and the trip does not complete on its own until then. See {{2}} for details.
```

**Urdu (Roman Urdu)**

```text
Musafir ne "{{1}}" wale safar mein masla report kiya hai. Pahar Safar jaanch karega, aur tab tak safar khud mukammal nahin hoga. Tafseel {{2}} par dekhein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: https://paharsafar.com/bookings

### pahar_dispute_new

Category: Utility

**English**

```text
Problem reported: {{1}} reported a problem with a trip on "{{2}}". Review it at {{3}} in the admin area.
```

**Urdu (Roman Urdu)**

```text
Masla report hua: {{1}} ne "{{2}}" wale safar mein masla report kiya hai. Admin mein {{3}} par dekhein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: Stone guest house in Karimabad
- {{3}}: https://paharsafar.com/bookings

### pahar_report_received

Category: Utility

**English**

```text
Thank you for reporting "{{1}}". Pahar Safar staff will look into it. See your updates at {{2}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Shukriya, aap ne "{{1}}" report kiya. Pahar Safar staff iski jaanch karega. Apni updates {{2}} par dekhein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: https://paharsafar.com/bookings

### pahar_report_new

Category: Utility

**English**

```text
New report: {{1}} reported "{{2}}". Reason: {{3}}. Review it at {{4}} in the admin area.
```

**Urdu (Roman Urdu)**

```text
Nayi report: {{1}} ne "{{2}}" ko report kiya hai. Wajah: {{3}}. Admin mein {{4}} par dekhein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: Stone guest house in Karimabad
- {{3}}: The photos do not match the rooms
- {{4}}: https://paharsafar.com/bookings

### pahar_report_resolved

Category: Utility

**English**

```text
Thank you for your report about "{{1}}". Pahar Safar looked into it: {{2}}. See your updates at {{3}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Shukriya, aap ki "{{1}}" wali report par Pahar Safar ne jaanch kar li hai: {{2}}. Apni updates {{3}} par dekhein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: The photos do not match the rooms
- {{3}}: https://paharsafar.com/bookings

### pahar_dispute_resolved_completed

Category: Utility

**English**

```text
Pahar Safar resolved the problem reported on "{{1}}": the trip is completed. Note: {{2}}. See {{3}} for details.
```

**Urdu (Roman Urdu)**

```text
Pahar Safar ne "{{1}}" wale masle ka faisla kar diya hai: safar mukammal hai. Note: {{2}}. Tafseel {{3}} par dekhein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: The photos do not match the rooms
- {{3}}: https://paharsafar.com/bookings

### pahar_dispute_resolved_cancelled

Category: Utility

**English**

```text
Pahar Safar resolved the problem reported on "{{1}}": the trip is cancelled. Note: {{2}}. See {{3}} for details.
```

**Urdu (Roman Urdu)**

```text
Pahar Safar ne "{{1}}" wale masle ka faisla kar diya hai: safar cancel hai. Note: {{2}}. Tafseel {{3}} par dekhein.
```

Samples:

- {{1}}: Stone guest house in Karimabad
- {{2}}: The photos do not match the rooms
- {{3}}: https://paharsafar.com/bookings

### pahar_two_factor_reset

Category: Utility

**English**

```text
Pahar Safar staff reset your two-step sign-in. Set it up again with your authenticator app at {{1}} when you next sign in.
```

**Urdu (Roman Urdu)**

```text
Pahar Safar staff ne aap ka two-step sign-in reset kar diya hai. Agli baar sign in par {{1}} par authenticator app se dobara set karein.
```

Samples:

- {{1}}: https://paharsafar.com/bookings

### pahar_trip_request_closed_by_admin

Category: Utility

**English**

```text
Pahar Safar closed your trip request ({{1}}): {{2}}. You can post a new one at {{3}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Pahar Safar ne aap ki trip request ({{1}}) band kar di hai: {{2}}. Nayi request {{3}} par post kar sakte hain.
```

Samples:

- {{1}}: Hunza, 12 to 15 March, 2 people
- {{2}}: The photos do not match the rooms
- {{3}}: https://paharsafar.com/bookings

### pahar_account_suspended

Category: Utility

**English**

```text
Your Pahar Safar account has been suspended: {{1}}. If you think this is a mistake, see {{2}} or contact support.
```

**Urdu (Roman Urdu)**

```text
Aap ka Pahar Safar account suspend kar diya gaya hai: {{1}}. Agar yeh ghalti hai to {{2}} dekhein ya support se rabta karein.
```

Samples:

- {{1}}: The photos do not match the rooms
- {{2}}: https://paharsafar.com/bookings

### pahar_cancel_warning

Category: Utility

**English**

```text
Warning: you cancelled a confirmed booking. Cancellations lower your place in search and can limit your account. Please only accept trips you can run. Details: {{1}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Khabardar: aap ne ek confirm booking cancel ki hai. Cancellation se search mein aap ki jagah neeche jati hai aur account mehdood ho sakta hai. Sirf woh trips accept karein jo aap chala sakein. Tafseel {{1}} par.
```

Samples:

- {{1}}: https://paharsafar.com/bookings

### pahar_cancel_final_warning

Category: Utility

**English**

```text
Final warning: {{1}} cancelled bookings in the last 90 days. Your listings now appear lower in search, and one more stops you adding new listings. Details: {{2}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Aakhri warning: pichle 90 din mein {{1}} bookings cancel hui hain. Aap ki listings ab search mein neeche hain, aur ek aur cancellation par aap nayi listings add nahin kar sakenge. Tafseel {{2}} par.
```

Samples:

- {{1}}: 3
- {{2}}: https://paharsafar.com/bookings

### pahar_cancel_restricted

Category: Utility

**English**

```text
Your account is restricted after {{1}} cancelled bookings in the last 90 days. You cannot add new listings and are not shown as Top rated until older cancellations pass 90 days. Details: {{2}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Pichle 90 din mein {{1}} cancellations ki wajah se aap ka account mehdood hai. Jab tak purani cancellations 90 din se purani na hon, aap nayi listings add nahin kar sakte aur Top rated nahin dikhenge. Tafseel {{2}} par.
```

Samples:

- {{1}}: 3
- {{2}}: https://paharsafar.com/bookings

### pahar_cancel_under_review

Category: Utility

**English**

```text
Your account is under review after {{1}} cancelled bookings in the last 90 days. Our team will contact you and may suspend the account. Details: {{2}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Pichle 90 din mein {{1}} cancellations ki wajah se aap ka account review mein hai. Hamari team aap se rabta karegi aur account suspend ho sakta hai. Tafseel {{2}} par.
```

Samples:

- {{1}}: 3
- {{2}}: https://paharsafar.com/bookings

### pahar_cancel_review_needed

Category: Utility

**English**

```text
Account to review: {{1}} cancelled {{2}} confirmed bookings in 90 days. Review it at {{3}} in the admin area.
```

**Urdu (Roman Urdu)**

```text
Account review karein: {{1}} ne 90 din mein {{2}} confirm bookings cancel ki hain. Admin mein {{3}} par dekhein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: 3
- {{3}}: https://paharsafar.com/bookings

### pahar_new_message

Category: Utility

**English**

```text
New message: {{1}} wrote to you about {{2}}. Read and reply at {{3}} on Pahar Safar.
```

**Urdu (Roman Urdu)**

```text
Naya message: {{1}} ne {{2}} ke baare mein message bheja hai. {{3}} par parh kar jawab dein.
```

Samples:

- {{1}}: Ayesha Khan
- {{2}}: Hunza, 12 to 15 March, 2 people
- {{3}}: https://paharsafar.com/bookings
