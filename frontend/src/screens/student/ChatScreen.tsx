import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Send,
  Sparkles,
  ShieldCheck,
  RotateCcw,
  Bot,
  User,
  Info,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { apiService, getErrorMessage } from "../../services/api";
import { Card, Header } from "../../components/ui";

interface ChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  time: string;
  isError?: boolean;
  disclaimer?: string;
  instant?: boolean;
}

const formatTime = (value?: string | Date): string =>
  (value ? new Date(value) : new Date()).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

const COACH_PROMPTS = [
  "How much have I saved so far?",
  "How is my goal going?",
  "Which budgets am I close to?",
  "How do micro-savings and round-ups work?",
  "Tips for avoiding impulsive purchases on campus",
];

const ADVISOR_PROMPTS = [
  "What is a low-risk index fund?",
  "How does compounding interest work?",
  "Should I prioritize an emergency fund first?",
];

export const ChatScreen = () => {
  const [activeMode, setActiveMode] = useState<"coach" | "advisor">("coach");
  const [coachMessages, setCoachMessages] = useState<ChatMessage[]>([]);
  const [advisorMessages, setAdvisorMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [thinkingSeconds, setThinkingSeconds] = useState(0);
  const [historyLimit, setHistoryLimit] = useState(20);
  const [hasMoreHistory, setHasMoreHistory] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const triggerHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore on web
    }
  };

  const activeMessages = activeMode === "coach" ? coachMessages : advisorMessages;

  useEffect(() => {
    let cancelled = false;
    setLoadingHistory(true);
    apiService
      .getCoachHistory(historyLimit)
      .then((items) => {
        if (cancelled) return;
        const restored: ChatMessage[] = [];
        [...items].reverse().forEach((item) => {
          const time = formatTime(item.created_at);
          restored.push({
            id: `hist-q-${item.chat_id}`,
            sender: "user",
            text: item.question,
            time,
          });
          restored.push({
            id: `hist-a-${item.chat_id}`,
            sender: "ai",
            text: item.response,
            time,
            instant: item.role === "calculated",
          });
        });
        setHasMoreHistory(items.length === historyLimit && historyLimit < 100);
        setCoachMessages((prev) => (historyLimit > 20 || prev.length === 0 ? restored : prev));
      })
      .catch((e) => console.warn("Could not load chat history:", e?.message))
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [historyLimit]);

  useEffect(() => {
    if (!isTyping) {
      setThinkingSeconds(0);
      return;
    }
    const timer = setInterval(() => setThinkingSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isTyping]);

  useEffect(() => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 120);
  }, [coachMessages, advisorMessages, isTyping, activeMode]);

  const handleSend = async (textToSend?: string) => {
    const messageText = (textToSend !== undefined ? textToSend : inputText).trim();
    if (!messageText || isTyping) return;

    triggerHaptic();
    setInputText("");

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: "user",
      text: messageText,
      time: formatTime(),
    };

    const mode = activeMode;
    const append = (msg: ChatMessage) =>
      mode === "coach"
        ? setCoachMessages((prev) => [...prev, msg])
        : setAdvisorMessages((prev) => [...prev, msg]);

    append(userMsg);
    setIsTyping(true);

    try {
      if (mode === "coach") {
        const res = await apiService.chatWithCoach(messageText);
        append({
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: res.response,
          time: formatTime(),
          instant: res.role === "calculated",
        });
      } else {
        const res = await apiService.askAdvisor(messageText);
        append({
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: res.response,
          time: formatTime(),
          disclaimer: res.disclaimer,
        });
      }
    } catch (err: any) {
      console.warn("Chat API error:", err?.message);
      append({
        id: `err-${Date.now()}`,
        sender: "ai",
        text: getErrorMessage(err, "Could not reach the assistant. Please try again."),
        time: formatTime(),
        isError: true,
      });
    } finally {
      setIsTyping(false);
    }
  };

  const handleRetryLast = () => {
    const messages = activeMode === "coach" ? coachMessages : advisorMessages;
    const lastUser = [...messages].reverse().find((m) => m.sender === "user");
    if (lastUser) {
      handleSend(lastUser.text);
    }
  };

  const suggestionPrompts = activeMode === "coach" ? COACH_PROMPTS : ADVISOR_PROMPTS;

  return (
    <SafeAreaView className="flex-1 bg-cream" edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 bg-cream"
      >
        <View className="px-3 pt-1 pb-2 border-b border-border-light bg-cream">
          <Header
            title="Ask Penny Pilot"
            subtitle="Your savings coach & money-basics tutor"
            showLogo
            logoSize={64}
            showNotification={false}
            className="mb-2"
          />

          {/* Mode Switcher Tabs */}
          <View className="flex-row bg-sage-tint p-1 rounded-[16px] border-[1.5px] border-primary">
            <TouchableOpacity
              onPress={() => {
                triggerHaptic();
                setActiveMode("coach");
              }}
              activeOpacity={0.8}
              className={`flex-1 py-2 px-3 rounded-[12px] items-center flex-row justify-center ${
                activeMode === "coach" ? "bg-primary" : ""
              }`}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeMode === "coach" }}
            >
              <Sparkles
                size={14}
                color={activeMode === "coach" ? "#ffffff" : "#355f4d"}
              />
              <Text
                className={`text-sm ml-1.5 font-londrina ${
                  activeMode === "coach" ? "text-white" : "text-text-secondary"
                }`}
              >
                Savings Coach
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                triggerHaptic();
                setActiveMode("advisor");
              }}
              activeOpacity={0.8}
              className={`flex-1 py-2 px-3 rounded-[12px] items-center flex-row justify-center ${
                activeMode === "advisor" ? "bg-primary" : ""
              }`}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeMode === "advisor" }}
            >
              <ShieldCheck
                size={14}
                color={activeMode === "advisor" ? "#ffffff" : "#355f4d"}
              />
              <Text
                className={`text-sm ml-1.5 font-londrina ${
                  activeMode === "advisor" ? "text-white" : "text-text-secondary"
                }`}
              >
                Money Basics
              </Text>
            </TouchableOpacity>
          </View>

          <View className="flex-row items-center bg-sage-light border border-primary rounded-[14px] px-3 py-1.5 mt-2">
            <Info size={13} color="#144a32" />
            <Text className="text-xs text-primary font-londrina-light flex-1 ml-1.5">
              {activeMode === "coach"
                ? "Figures come from your Penny Pilot data, not the AI."
                : "General education only — not personalised investment advice."}
            </Text>
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{
            paddingHorizontal: 12,
            paddingTop: 12,
            paddingBottom: 14,
            flexGrow: 1,
          }}
          className="flex-1"
        >
          {activeMessages.length === 0 ? (
            <View>
              <Card variant="default" padding="md" className="mb-3 items-center">
                <View className="w-12 h-12 rounded-full bg-sage-light border border-primary items-center justify-center mb-2">
                  <Bot size={22} color="#144a32" />
                </View>
                <Text className="text-[19px] font-londrina text-primary text-center">
                  {activeMode === "coach"
                    ? "Meet your Penny Pilot Coach"
                    : "Welcome to Money Basics"}
                </Text>
                <Text className="text-[13px] text-text-muted font-londrina-light text-center mt-0.5 max-w-xs">
                  {activeMode === "coach"
                    ? "Ask about your savings, goals, or tips on avoiding impulse spends."
                    : "Learn how saving, compounding, and emergency funds work."}
                </Text>
              </Card>

              <Text className="text-xs font-londrina text-text-secondary mb-2 px-0.5">
                Suggested Questions:
              </Text>
              <View className="gap-2">
                {suggestionPrompts.map((prompt, idx) => (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => handleSend(prompt)}
                    activeOpacity={0.8}
                    className="bg-surface px-3.5 py-2.5 rounded-[14px] border-[1.5px] border-primary"
                    accessibilityRole="button"
                    accessibilityLabel={prompt}
                  >
                    <Text className="text-sm font-londrina text-primary">
                      "{prompt}"
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : (
            <View className="gap-2.5">
              {activeMode === "coach" && hasMoreHistory && (
                <TouchableOpacity
                  onPress={() => setHistoryLimit((lim) => Math.min(lim + 20, 100))}
                  disabled={loadingHistory}
                  className="self-center px-3.5 py-1.5 rounded-full bg-sage-tint border border-primary mb-1"
                  accessibilityRole="button"
                  accessibilityLabel="Load earlier chat messages"
                >
                  <Text className="text-xs font-londrina text-primary">
                    {loadingHistory ? "Loading…" : "Load earlier messages"}
                  </Text>
                </TouchableOpacity>
              )}

              {activeMessages.map((msg) => {
                const isUser = msg.sender === "user";

                return (
                  <View
                    key={msg.id}
                    className={`flex-row mb-1 ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    {!isUser && (
                      <View className="w-7 h-7 rounded-full bg-primary items-center justify-center mr-2 mt-1">
                        <Bot size={14} color="#ffffff" />
                      </View>
                    )}

                    <View className="max-w-[84%]">
                      <View
                        className={`p-3 rounded-[16px] border-[1.5px] ${
                          isUser
                            ? "bg-primary border-primary rounded-tr-sm"
                            : msg.isError
                            ? "bg-danger-light border-danger rounded-tl-sm"
                            : "bg-surface border-primary rounded-tl-sm"
                        }`}
                      >
                        <Text
                          className={`text-sm font-londrina-light leading-snug ${
                            isUser
                              ? "text-white font-londrina"
                              : msg.isError
                              ? "text-danger font-londrina"
                              : "text-primary"
                          }`}
                        >
                          {msg.text}
                        </Text>

                        {msg.disclaimer && (
                          <Text className="text-xs text-text-muted font-londrina-light mt-1.5">
                            {msg.disclaimer}
                          </Text>
                        )}

                        {msg.isError && (
                          <TouchableOpacity
                            onPress={handleRetryLast}
                            className="flex-row items-center mt-2 self-start"
                          >
                            <RotateCcw size={12} color="#ba1a1a" />
                            <Text className="text-xs font-londrina text-danger ml-1 underline">
                              Tap to retry
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      <Text
                        className={`text-xs text-text-muted font-londrina-light mt-0.5 ${
                          isUser ? "text-right mr-1" : "ml-1"
                        }`}
                      >
                        {msg.instant ? `Instant answer from your data · ${msg.time}` : msg.time}
                      </Text>
                    </View>

                    {isUser && (
                      <View className="w-7 h-7 rounded-full bg-sage-light items-center justify-center ml-2 mt-1 border border-primary">
                        <User size={14} color="#144a32" />
                      </View>
                    )}
                  </View>
                );
              })}

              {isTyping && (
                <View className="flex-row items-center mt-1">
                  <View className="w-7 h-7 rounded-full bg-primary items-center justify-center mr-2">
                    <Bot size={14} color="#ffffff" />
                  </View>
                  <View className="bg-surface border-[1.5px] border-primary px-3.5 py-2.5 rounded-[16px] flex-row items-center">
                    <ActivityIndicator size="small" color="#144a32" />
                    <Text className="text-xs text-text-muted font-londrina-light ml-2">
                      {thinkingSeconds >= 8
                        ? "Still thinking… the AI runs on this device and can be slow when it's busy."
                        : "Penny Pilot is thinking..."}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}
        </ScrollView>

        {/* Composer */}
        <View className="bg-surface border-t border-border-light px-3 py-2.5 flex-row items-center">
          <TextInput
            value={inputText}
            onChangeText={setInputText}
            placeholder={
              activeMode === "coach"
                ? "Ask coach anything about your savings..."
                : "Ask a money-basics question..."
            }
            placeholderTextColor="#6b726c"
            className="flex-1 bg-cream border-[1.5px] border-primary rounded-[16px] px-3.5 py-2 text-sm text-primary font-londrina mr-2 min-h-[44px]"
            multiline
            maxLength={500}
            onSubmitEditing={() => handleSend()}
            onKeyPress={(e: any) => {
              if (Platform.OS === "web" && e.nativeEvent?.key === "Enter" && !e.nativeEvent?.shiftKey) {
                e.preventDefault?.();
                handleSend();
              }
            }}
          />
          <TouchableOpacity
            onPress={() => handleSend()}
            disabled={!inputText.trim() || isTyping}
            className={`w-11 h-11 rounded-[16px] items-center justify-center border-[1.5px] border-primary ${
              inputText.trim() && !isTyping ? "bg-primary" : "bg-sage-tint"
            }`}
            accessibilityRole="button"
            accessibilityLabel="Send message"
          >
            <Send size={18} color={inputText.trim() && !isTyping ? "#ffffff" : "#6b726c"} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default ChatScreen;
