import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState, type ComponentProps } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { CityPicker } from "@/components/city-picker";
import { DateField } from "@/components/date-field";
import { colors } from "@/components/theme";
import { Button, Card, Chip, ErrorText, Field, Heading, Label, Loading, Muted, Notice, Screen, SelectRow } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { addDays, digitsOnly, rupees } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Options } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

type Kind = "TOUR" | "SERVICE";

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

function KindCard({
  icon,
  title,
  text,
  selected,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  title: string;
  text: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={{
        flex: 1,
        borderRadius: 14,
        borderWidth: 2,
        borderColor: selected ? colors.accent : colors.line,
        backgroundColor: selected ? colors.accentSoft : "#fff",
        padding: 14,
        gap: 6,
      }}
    >
      <Ionicons name={icon} size={26} color={selected ? colors.accent : colors.muted} />
      <Text style={{ fontSize: 16, fontWeight: "700", color: colors.ink }}>{title}</Text>
      <Text style={{ fontSize: 13, color: colors.muted, lineHeight: 18 }}>{text}</Text>
    </Pressable>
  );
}

function PostForm({ options }: { options: Options }) {
  const { call } = useSession();
  const tomorrow = addDays(options.today, 1);
  const [kind, setKind] = useState<Kind>("TOUR");
  const [places, setPlaces] = useState<string[]>([]);
  const [services, setServices] = useState<string[]>(options.tourServices.map((s) => s.key));
  const [stayLevel, setStayLevel] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [cityId, setCityId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [people, setPeople] = useState(2);
  const [budget, setBudget] = useState("");
  const [note, setNote] = useState("");
  const [phone, setPhone] = useState(options.phone);
  const [picker, setPicker] = useState<"places" | "city" | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // An error goes away as soon as its field is changed.
  const fixed = (key: string) =>
    setErrors((all) => {
      if (!all[key]) return all;
      const rest = { ...all };
      delete rest[key];
      return rest;
    });
  const cityName = (id: string) => options.cities.find((c) => c.id === id)?.name ?? "";
  const tour = kind === "TOUR";

  async function submit() {
    setBusy(true);
    setError("");
    setErrors({});
    try {
      const body = tour
        ? { kind, places, services, stayLevel, startDate, endDate, people, budget: digitsOnly(budget), note, contactPhone: phone }
        : { kind, categoryId, locationId: cityId, startDate, endDate, people, budget: digitsOnly(budget), note, contactPhone: phone };
      const result = await call<{ id: string }>("/requests", body);
      setPlaces([]);
      setNote("");
      setBudget("");
      setStartDate("");
      setEndDate("");
      router.push({ pathname: "/request/[id]", params: { id: result.id, posted: "1" } });
    } catch (e) {
      if (e instanceof ApiError) {
        setErrors(e.fieldErrors);
        setError(e.message);
      } else setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Heading>What do you need?</Heading>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <KindCard
          icon="map"
          title="Complete tour"
          text="Hotels, transport and guide, planned by one company"
          selected={tour}
          onPress={() => {
            setKind("TOUR");
            fixed("kind");
          }}
        />
        <KindCard
          icon="car"
          title="One service"
          text="Just a hotel, a jeep or a guide"
          selected={!tour}
          onPress={() => {
            setKind("SERVICE");
            fixed("kind");
          }}
        />
      </View>
      <ErrorText>{errors.kind}</ErrorText>

      <Card style={{ marginTop: 4 }}>
        {tour ? (
          <>
            <SelectRow
              label="Places to visit"
              value={places.map(cityName).join(" → ")}
              placeholder={`Choose up to ${options.limits.maxPlaces} places`}
              onPress={() => setPicker("places")}
              error={errors.places}
            />
            <Label>Include in the tour</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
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
            <ErrorText>{errors.services}</ErrorText>
            {services.includes("STAY") && (
              <View style={{ marginTop: 16 }}>
                <Label>Hotel standard</Label>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  <Chip
                    label="Any"
                    selected={!stayLevel}
                    onPress={() => {
                      setStayLevel("");
                      fixed("stayLevel");
                    }}
                  />
                  {options.stayLevels.map((s) => (
                    <Chip
                      key={s.key}
                      label={s.name}
                      selected={stayLevel === s.key}
                      onPress={() => {
                        setStayLevel(s.key);
                        fixed("stayLevel");
                      }}
                    />
                  ))}
                </View>
                <ErrorText>{errors.stayLevel}</ErrorText>
              </View>
            )}
          </>
        ) : (
          <>
            <Label>Service</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {options.categories.map((c) => (
                <Chip
                  key={c.id}
                  label={c.name}
                  selected={categoryId === c.id}
                  onPress={() => {
                    setCategoryId(c.id);
                    fixed("categoryId");
                  }}
                />
              ))}
            </View>
            <ErrorText>{errors.categoryId}</ErrorText>
            <View style={{ height: 16 }} />
            <SelectRow
              label="Town"
              value={cityName(cityId)}
              placeholder="Choose a town"
              onPress={() => setPicker("city")}
              error={errors.locationId}
            />
          </>
        )}
      </Card>

      <Card>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <DateField
              label="From"
              value={startDate}
              min={tomorrow}
              error={errors.startDate}
              onChange={(day) => {
                setStartDate(day);
                fixed("startDate");
                fixed("endDate");
                if (!endDate || endDate < day) setEndDate(tour ? addDays(day, 3) : day);
              }}
            />
          </View>
          <View style={{ flex: 1 }}>
            <DateField
              label="To"
              value={endDate}
              min={startDate || tomorrow}
              error={errors.endDate}
              onChange={(day) => {
                setEndDate(day);
                fixed("endDate");
              }}
            />
          </View>
        </View>

        <Label>People</Label>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 4 }}>
          <StepButton
            icon="remove"
            label="One person less"
            disabled={people <= 1}
            onPress={() => {
              setPeople((n) => Math.max(1, n - 1));
              fixed("people");
            }}
          />
          <Text style={{ fontSize: 22, fontWeight: "700", minWidth: 40, textAlign: "center", color: colors.ink }}>{people}</Text>
          <StepButton
            icon="add"
            label="One person more"
            disabled={people >= options.limits.maxPeople}
            onPress={() => {
              setPeople((n) => Math.min(options.limits.maxPeople, n + 1));
              fixed("people");
            }}
          />
        </View>
        <ErrorText>{errors.people}</ErrorText>
        <View style={{ height: 16 }} />

        <Field
          label="Budget for everything (optional)"
          value={budget}
          onChangeText={(text) => {
            setBudget(digitsOnly(text));
            fixed("budget");
          }}
          keyboardType="number-pad"
          placeholder="e.g. 150000"
          hint={budget ? rupees(budget) : "In rupees. Leave empty to see what vendors suggest."}
          error={errors.budget}
        />
        <Field
          label="Tell vendors about your trip"
          value={note}
          onChangeText={(text) => {
            setNote(text);
            fixed("note");
          }}
          multiline
          maxLength={options.limits.noteMax}
          placeholder={
            tour
              ? "e.g. Family with 2 kids, we want an easy pace, a day at Attabad Lake and good food."
              : "e.g. Jeep from Skardu airport to Shigar, with a stop at the cold desert."
          }
          hint={`At least ${options.limits.noteMin} letters. Do not add phone numbers; they are shared after you accept an offer.`}
          error={errors.note}
        />
        <Field
          label="Your phone"
          value={phone}
          onChangeText={(text) => {
            setPhone(text);
            fixed("contactPhone");
          }}
          keyboardType="phone-pad"
          autoComplete="tel"
          placeholder="03xx xxxxxxx"
          hint="Only the vendor you choose gets it."
          error={errors.contactPhone}
        />
      </Card>

      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button title="Post my trip" icon="paper-plane" onPress={submit} loading={busy} />
      <Muted style={{ textAlign: "center" }}>
        {tour ? "Complete tours take offers for 5 days." : "Requests take offers for 3 days."} It is free.
      </Muted>

      <CityPicker
        visible={picker === "places"}
        title="Places to visit"
        cities={options.cities}
        selected={places}
        max={options.limits.maxPlaces}
        onClose={() => setPicker(null)}
        onChange={(ids) => {
          setPlaces(ids);
          fixed("places");
        }}
      />
      <CityPicker
        visible={picker === "city"}
        title="Choose a town"
        cities={options.cities}
        selected={cityId ? [cityId] : []}
        max={1}
        onClose={() => setPicker(null)}
        onChange={(ids) => {
          setCityId(ids[0] ?? "");
          fixed("locationId");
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
