import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState, type ComponentProps, type ReactNode } from "react";
import { Linking, Pressable, Text, TextInput, View } from "react-native";
import { CityPicker } from "@/components/city-picker";
import { CalendarModal } from "@/components/date-field";
import { colors } from "@/components/theme";
import { Button, Card, Chip, ErrorText, Field, Loading, Muted, Notice, Screen } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { addDays, dateRange, digitsOnly, niceDate, rupees } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Options } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

export default function PostTrip() {
  const { user } = useSession();
  const { data: options, error: loadError, refresh } = useLoad<Options>("/options");
  if (!options)
    return loadError ? (
      <Screen onRefresh={refresh}>
        <Notice tone="error">{loadError}</Notice>
      </Screen>
    ) : (
      <Loading />
    );

  if (user?.nextStep) {
    const email = user.nextStep === "email";
    return (
      <Screen>
        <Notice tone="warn">
          {email
            ? "Please confirm your email first. We sent you a link when you signed up."
            : "Before posting a trip, send your identity check (CNIC or passport) on the website. It takes two minutes and keeps everyone safe."}
        </Notice>
        <Button
          title={email ? "Open the website" : "Do the identity check"}
          onPress={() => Linking.openURL(`${user.websiteUrl.replace(/\/$/, "")}${email ? "/account" : "/verification"}`)}
        />
      </Screen>
    );
  }
  return <PostForm options={options} />;
}

type Icon = ComponentProps<typeof Ionicons>["name"];

// One "add to your post" row: an icon, what it is, and what was chosen. Required rows
// show a small dot until they are filled.
function PostRow({
  icon,
  label,
  value,
  placeholder,
  required,
  error,
  onPress,
  children,
}: {
  icon: Icon;
  label: string;
  value?: string;
  placeholder?: string;
  required?: boolean;
  error?: string;
  onPress?: () => void;
  children?: ReactNode;
}) {
  const inner = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingVertical: 8 }}>
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 999,
          backgroundColor: error ? colors.dangerSoft : colors.accentSoft,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={20} color={error ? colors.danger : colors.accentDark} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={{ fontSize: 13, fontWeight: "700", color: colors.muted, letterSpacing: 0.3 }}>{label.toUpperCase()}</Text>
          {required && !value && <View style={{ width: 7, height: 7, borderRadius: 999, backgroundColor: colors.danger }} />}
        </View>
        {children ?? (
          <Text style={{ fontSize: 16, color: value ? colors.ink : "#9aa0a6", marginTop: 2 }} numberOfLines={2}>
            {value || placeholder}
          </Text>
        )}
      </View>
      {onPress && <Ionicons name="chevron-forward" size={20} color="#b0b5ba" />}
    </View>
  );
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: colors.line }}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress}
          style={({ pressed }) => pressed && { opacity: 0.7 }}
        >
          {inner}
        </Pressable>
      ) : (
        inner
      )}
      {error ? <Text style={{ color: colors.danger, fontSize: 14, marginLeft: 50, marginTop: -4, marginBottom: 8 }}>{error}</Text> : null}
    </View>
  );
}

// "Post a trip" works like writing a post: the trip in your own words first, then a
// few rows for what vendors must know. Only the words, places, dates and people are
// required. One place and one service is sent as a single-service request; anything
// more is a complete tour, so nobody has to choose between the two.
function PostForm({ options }: { options: Options }) {
  const { call, user } = useSession();
  const tomorrow = addDays(options.today, 1);
  const [text, setText] = useState("");
  const [places, setPlaces] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [people, setPeople] = useState(2);
  const [services, setServices] = useState<string[]>(options.tourServices.map((s) => s.key));
  const [budget, setBudget] = useState("");
  const [stayLevel, setStayLevel] = useState("");
  const [phone, setPhone] = useState(options.phone);
  const [editPhone, setEditPhone] = useState(!options.phone);
  const [more, setMore] = useState(false);
  const [sheet, setSheet] = useState<"places" | "start" | "end" | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const fixed = (...keys: string[]) =>
    setErrors((all) => (keys.some((k) => all[k]) ? Object.fromEntries(Object.entries(all).filter(([k]) => !keys.includes(k))) : all));
  const cityName = (id: string) => options.cities.find((c) => c.id === id)?.name ?? "";
  const single = places.length === 1 && services.length === 1;
  const serviceName = (key: string) => options.tourServices.find((s) => s.key === key)?.name ?? key;

  // Checks done here first, so the common mistakes get a friendly hint at once.
  function missing() {
    const found: Record<string, string> = {};
    if (text.trim().length < options.limits.noteMin)
      found.note = `Write a few words about your trip (at least ${options.limits.noteMin} letters).`;
    if (!places.length) found.places = "Add where you want to go.";
    if (!startDate) found.startDate = "Add when you start.";
    if (!services.length) found.services = "Choose at least one thing you need.";
    if (!phone.trim()) found.contactPhone = "Add your phone number.";
    return found;
  }

  async function submit() {
    setError("");
    const local = missing();
    if (Object.keys(local).length) {
      setErrors(local);
      setError("A few things are missing. They are marked in red.");
      return;
    }
    setBusy(true);
    setErrors({});
    const common = { startDate, endDate: endDate || startDate, people, budget: digitsOnly(budget), note: text.trim(), contactPhone: phone };
    const body = single
      ? { ...common, kind: "SERVICE", categoryId: options.categories.find((c) => c.key === services[0])?.id, locationId: places[0] }
      : { ...common, kind: "TOUR", places, services, stayLevel };
    try {
      const result = await call<{ id: string }>("/requests", body);
      setText("");
      setPlaces([]);
      setStartDate("");
      setEndDate("");
      setBudget("");
      router.push({ pathname: "/request/[id]", params: { id: result.id, posted: "1" } });
    } catch (e) {
      if (e instanceof ApiError) {
        // A single-service request names its town and service differently.
        const { locationId, categoryId, ...rest } = e.fieldErrors;
        setErrors({ ...rest, ...(locationId ? { places: locationId } : {}), ...(categoryId ? { services: categoryId } : {}) });
        setError(e.message);
      } else setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const when = startDate ? dateRange(startDate, endDate || startDate) : "";
  const name = user?.name ?? "";

  return (
    <Screen>
      {options.openRequests >= options.limits.maxOpen && (
        <Notice tone="warn">
          <Text style={{ color: colors.amber, fontSize: 15, lineHeight: 21 }}>
            {`You already have ${options.openRequests} trips taking offers, the most at one time. Book or close one to post another.`}
          </Text>
          <Pressable accessibilityRole="button" onPress={() => router.push("/home")} style={{ marginTop: 8 }}>
            <Text style={{ color: colors.accentDark, fontWeight: "700", fontSize: 15 }}>See my trips</Text>
          </Pressable>
        </Notice>
      )}
      <Card style={{ paddingBottom: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 999,
              backgroundColor: colors.accent,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: "#fff", fontSize: 18, fontWeight: "800" }}>{name.slice(0, 1).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: "700", color: colors.ink }}>{name}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Ionicons name="shield-checkmark" size={13} color={colors.muted} />
              <Text style={{ fontSize: 13, color: colors.muted }}>Seen by verified vendors only</Text>
            </View>
          </View>
        </View>

        <TextInput
          value={text}
          onChangeText={(value) => {
            setText(value);
            fixed("note");
          }}
          multiline
          maxLength={options.limits.noteMax}
          placeholder={
            "Where do you want to go? Tell vendors about your trip…\n\ne.g. Family of 4, easy pace, Attabad Lake and local food."
          }
          placeholderTextColor="#9aa0a6"
          textAlignVertical="top"
          accessibilityLabel="Your trip"
          style={{ fontSize: 18, lineHeight: 26, color: colors.ink, minHeight: 150, marginTop: 12, marginBottom: 8, padding: 0 }}
        />
        {errors.note ? <ErrorText>{errors.note}</ErrorText> : null}
        <Text style={{ fontSize: 12, color: colors.muted, marginBottom: 8 }}>
          No phone numbers here. They are shared when you book.
        </Text>

        <PostRow
          icon="location"
          label="Where"
          required
          value={places.map(cityName).join(" → ")}
          placeholder={`Add places (up to ${options.limits.maxPlaces})`}
          error={errors.places}
          onPress={() => setSheet("places")}
        />
        <PostRow
          icon="calendar"
          label="When"
          required
          value={when}
          placeholder="Add dates"
          error={errors.startDate ?? errors.endDate}
          onPress={() => setSheet("start")}
        />
        <PostRow icon="people" label="People" value={String(people)} error={errors.people}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginTop: 4 }}>
            <StepButton icon="remove" label="One person less" disabled={people <= 1} onPress={() => setPeople((n) => Math.max(1, n - 1))} />
            <Text style={{ fontSize: 20, fontWeight: "700", minWidth: 32, textAlign: "center", color: colors.ink }}>{people}</Text>
            <StepButton
              icon="add"
              label="One person more"
              disabled={people >= options.limits.maxPeople}
              onPress={() => setPeople((n) => Math.min(options.limits.maxPeople, n + 1))}
            />
          </View>
        </PostRow>
        <PostRow icon="briefcase" label="I need" value={services.length ? "set" : ""} required error={errors.services}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
            {options.tourServices.map((s) => (
              <Chip
                key={s.key}
                label={s.name}
                selected={services.includes(s.key)}
                onPress={() => {
                  fixed("services");
                  setServices((list) => (list.includes(s.key) ? list.filter((x) => x !== s.key) : [...list, s.key]));
                }}
              />
            ))}
          </View>
        </PostRow>
        <PostRow icon="call" label="Phone" value={phone} required error={errors.contactPhone}>
          {editPhone ? (
            <TextInput
              value={phone}
              onChangeText={(value) => {
                setPhone(value);
                fixed("contactPhone");
              }}
              keyboardType="phone-pad"
              autoComplete="tel"
              placeholder="03xx xxxxxxx"
              placeholderTextColor="#9aa0a6"
              accessibilityLabel="Phone"
              style={{ fontSize: 16, color: colors.ink, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#cfd3d7" }}
            />
          ) : (
            <Pressable accessibilityRole="button" onPress={() => setEditPhone(true)} style={{ flexDirection: "row", gap: 8, marginTop: 2 }}>
              <Text style={{ fontSize: 16, color: colors.ink }}>{phone}</Text>
              <Text style={{ fontSize: 16, color: colors.accentDark, fontWeight: "600" }}>Change</Text>
            </Pressable>
          )}
          <Text style={{ fontSize: 12, color: colors.muted, marginTop: 4 }}>Only the vendor you book gets it.</Text>
        </PostRow>

        <Pressable
          accessibilityRole="button"
          onPress={() => setMore((v) => !v)}
          style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 48, borderTopWidth: 1, borderTopColor: colors.line }}
        >
          <Ionicons name={more ? "chevron-down" : "chevron-forward"} size={18} color={colors.accentDark} />
          <Text style={{ fontSize: 15, fontWeight: "700", color: colors.accentDark }}>
            {more ? "Fewer details" : "Add budget or hotel standard (optional)"}
          </Text>
        </Pressable>
        {more && (
          <View style={{ paddingBottom: 12 }}>
            <Field
              label="Budget for everything"
              value={budget}
              onChangeText={(value) => {
                setBudget(digitsOnly(value));
                fixed("budget");
              }}
              keyboardType="number-pad"
              placeholder="e.g. 150000"
              hint={budget ? rupees(budget) : "In rupees. Leave empty to see what vendors suggest."}
              error={errors.budget}
            />
            {services.includes("STAY") && !single && (
              <>
                <Text style={{ fontSize: 15, fontWeight: "600", color: colors.ink, marginBottom: 6 }}>Hotel standard</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  <Chip label="Any" selected={!stayLevel} onPress={() => setStayLevel("")} />
                  {options.stayLevels.map((s) => (
                    <Chip key={s.key} label={s.name} selected={stayLevel === s.key} onPress={() => setStayLevel(s.key)} />
                  ))}
                </View>
              </>
            )}
          </View>
        )}
      </Card>

      {places.length > 0 && services.length > 0 && (
        <Muted style={{ textAlign: "center" }}>
          {single
            ? `Vendors offering ${serviceName(services[0]).toLowerCase()} in ${cityName(places[0])} will see this. It takes offers for 3 days.`
            : "Tour companies and guides will see this as a complete tour. It takes offers for 5 days."}
        </Muted>
      )}
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button title="Post my trip" icon="paper-plane" onPress={submit} loading={busy} />
      <Muted style={{ textAlign: "center" }}>Free. You only pay the vendor you choose.</Muted>

      <CityPicker
        visible={sheet === "places"}
        title="Where do you want to go?"
        cities={options.cities}
        selected={places}
        max={options.limits.maxPlaces}
        onClose={() => setSheet(null)}
        onChange={(ids) => {
          setPlaces(ids);
          fixed("places");
        }}
      />
      <CalendarModal
        visible={sheet === "start"}
        title="First day of your trip"
        value={startDate}
        min={tomorrow}
        onClose={() => setSheet((s) => (s === "start" ? null : s))}
        onPick={(day) => {
          setStartDate(day);
          if (!endDate || endDate < day) setEndDate("");
          fixed("startDate", "endDate");
          // Ask for the last day straight after the first.
          setTimeout(() => setSheet("end"), 350);
        }}
      />
      <CalendarModal
        visible={sheet === "end"}
        title={startDate ? `Last day (trip starts ${niceDate(startDate)})` : "Last day of your trip"}
        value={endDate}
        min={startDate || tomorrow}
        onClose={() => setSheet((s) => (s === "end" ? null : s))}
        onPick={(day) => {
          setEndDate(day);
          fixed("endDate");
        }}
      />
    </Screen>
  );
}

function StepButton({ icon, label, disabled, onPress }: { icon: "add" | "remove"; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={{
        width: 48,
        height: 48,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: "#cfd3d7",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#fff",
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Ionicons name={icon} size={24} color={colors.accentDark} />
    </Pressable>
  );
}
