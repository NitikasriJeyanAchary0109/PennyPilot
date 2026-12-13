import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { apiService, getErrorMessage, RoundupSetting } from "../../services/api";
import { Alert } from "../../utils/dialogs";
import {
  ScreenContainer,
  Header,
  Card,
  Input,
  Button,
  Skeleton,
  ErrorState,
} from "../../components/ui";

type Choice = { kind: "smart" } | { kind: "preset"; step: number } | { kind: "custom" };

const formatINR = (value: string | number) =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const Option = ({
  label,
  hint,
  selected,
  onPress,
}: {
  label: string;
  hint?: string;
  selected: boolean;
  onPress: () => void;
}) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.75}
    className="flex-row items-center py-3 border-b border-border-light min-h-[48px]"
    accessibilityRole="radio"
    accessibilityState={{ selected }}
    accessibilityLabel={label}
  >
    <View
      className={`w-5 h-5 rounded-full border-2 items-center justify-center mr-3 ${
        selected ? "border-primary bg-sage-light" : "border-primary/50"
      }`}
    >
      {selected && <View className="w-2.5 h-2.5 rounded-full bg-primary" />}
    </View>
    <View className="flex-1">
      <Text className="text-[16px] font-londrina text-primary">{label}</Text>
      {hint ? (
        <Text className="text-xs text-text-muted font-londrina-light mt-0.5">{hint}</Text>
      ) : null}
    </View>
  </TouchableOpacity>
);

export const RoundupSettingsScreen = () => {
  const navigation = useNavigation<any>();
  const [saved, setSaved] = useState<RoundupSetting | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [choice, setChoice] = useState<Choice>({ kind: "smart" });
  const [customText, setCustomText] = useState("");
  const [preview, setPreview] = useState<RoundupSetting | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const setting = await apiService.getRoundupSetting();
      setSaved(setting);
      setPreview(setting);
      if (setting.step === null) {
        setChoice({ kind: "smart" });
      } else if (setting.presets.includes(setting.step)) {
        setChoice({ kind: "preset", step: setting.step });
      } else {
        setChoice({ kind: "custom" });
        setCustomText(String(setting.step));
      }
      setLoadError(null);
    } catch (e: any) {
      setLoadError(getErrorMessage(e, "Couldn't load your round-up rule."));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const minStep = saved?.min_step ?? 1;
  const maxStep = saved?.max_step ?? 500;

  const customValid =
    /^\d+$/.test(customText.trim()) &&
    Number(customText) >= minStep &&
    Number(customText) <= maxStep;
  const chosenStep: number | null | undefined =
    choice.kind === "smart"
      ? null
      : choice.kind === "preset"
      ? choice.step
      : customValid
      ? Number(customText)
      : undefined;

  const latestPreview = useRef(0);
  useEffect(() => {
    if (!saved || chosenStep === undefined) return;
    const requestId = ++latestPreview.current;
    if (chosenStep === saved.step) {
      setPreview(saved);
      return;
    }
    const timer = setTimeout(
      async () => {
        try {
          const result = await apiService.previewRoundupSetting(chosenStep);
          if (requestId === latestPreview.current) setPreview(result);
        } catch {
          // Preview optional
        }
      },
      choice.kind === "custom" ? 300 : 0
    );
    return () => clearTimeout(timer);
  }, [saved, chosenStep, choice.kind]);

  const unchanged = saved !== null && chosenStep === saved.step;

  const save = async () => {
    if (chosenStep === undefined) {
      setSaveError(`Enter a whole number of rupees from ${minStep} to ${maxStep}.`);
      return;
    }
    setSaveError(null);
    setSaving(true);
    try {
      const result = await apiService.updateRoundupSetting(chosenStep);
      setSaved(result);
      Alert.alert(
        "Round-up rule saved",
        `${result.rule} This applies to purchases you log from now on.`,
        [{ text: "OK", onPress: () => navigation.goBack() }]
      );
    } catch (e: any) {
      setSaveError(getErrorMessage(e, "Couldn't save your round-up rule."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer maxWidth={390} className="pt-2">
      <Header
        title="Round-up rule"
        subtitle="Choose how much spare change each purchase saves"
        onBack={() => navigation.goBack()}
        backLabel="Back"
        showLogo
        logoSize={60}
        showNotification={false}
        className="mb-2"
      />

      {loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : !saved ? (
        <View className="gap-3 py-2">
          <Skeleton width="100%" height={240} className="rounded-[18px]" />
          <Skeleton width="100%" height={130} className="rounded-[18px]" />
        </View>
      ) : (
        <View className="gap-3">
          <Text className="text-xs text-text-secondary font-londrina-light">
            Each purchase you log is rounded up and saved to your oldest active goal.
          </Text>

          <Card variant="default" padding="md">
            <Option
              label="Smart (default)"
              hint="₹127.60 → ₹128; whole rupees go to the next ₹10"
              selected={choice.kind === "smart"}
              onPress={() => setChoice({ kind: "smart" })}
            />
            {saved.presets.map((step) => (
              <Option
                key={step}
                label={step === 1 ? "Next whole rupee" : `Next ₹${step}`}
                selected={choice.kind === "preset" && choice.step === step}
                onPress={() => setChoice({ kind: "preset", step })}
              />
            ))}
            <Option
              label="Custom amount"
              hint={`Any whole number from ₹${minStep} to ₹${maxStep}`}
              selected={choice.kind === "custom"}
              onPress={() => setChoice({ kind: "custom" })}
            />
            {choice.kind === "custom" && (
              <Input
                label="Round up to the next multiple of (₹)"
                value={customText}
                onChangeText={setCustomText}
                keyboardType="number-pad"
                placeholder="e.g. 25"
                containerClassName="mt-3 mb-0"
                error={
                  customText && !customValid
                    ? `Enter a whole number from ${minStep} to ${maxStep}.`
                    : undefined
                }
              />
            )}
          </Card>

          {preview && (
            <Card variant="sage" padding="md">
              <Text className="text-[17px] font-londrina text-primary mb-0.5">
                What this saves
              </Text>
              <Text className="text-xs text-text-secondary font-londrina-light mb-2">
                {preview.rule}
              </Text>
              {preview.examples.map((example) => (
                <View
                  key={String(example.amount)}
                  className="flex-row justify-between py-1.5 border-t border-primary/15"
                  accessibilityLabel={`A ₹${formatINR(example.amount)} purchase saves ₹${formatINR(
                    example.roundup
                  )}`}
                >
                  <Text className="text-sm text-primary font-londrina-light">
                    ₹{formatINR(example.amount)} purchase
                  </Text>
                  <Text className="text-sm font-londrina text-primary">
                    {Number(example.roundup) > 0
                      ? `saves ₹${formatINR(example.roundup)}`
                      : "saves nothing"}
                  </Text>
                </View>
              ))}
            </Card>
          )}

          {saveError && (
            <Text className="text-xs text-danger font-londrina" accessibilityRole="alert">
              {saveError}
            </Text>
          )}

          <Button
            title={unchanged ? "Saved" : "Save rule"}
            onPress={save}
            loading={saving}
            disabled={saving || unchanged}
            size="lg"
          />

          <Text className="text-xs text-text-muted font-londrina-light text-center">
            Round-ups already saved stay as they are.
          </Text>
        </View>
      )}
    </ScreenContainer>
  );
};

export default RoundupSettingsScreen;
