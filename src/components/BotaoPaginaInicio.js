import React from "react";
import { useNavigation } from "@react-navigation/native";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function BotaoPaginaInicio({
  BGcolor,
  destinationPage,
  image,
  name,
  subtitulo,
  params,
}) {
  const navegacao = useNavigation();

  return (
    <TouchableOpacity
      style={[styles.button, { backgroundColor: BGcolor }]}
      onPress={() => navegacao.navigate(destinationPage, params)}
      activeOpacity={0.82}
      accessibilityRole="button"
      accessibilityLabel={name}
    >
      <View style={styles.topLinha}>
        <View style={styles.iconWrapper}>{image}</View>
        <Ionicons name="arrow-forward" size={16} color="rgba(255,255,255,0.6)" />
      </View>

      <View style={styles.infoWrapper}>
        <Text style={styles.text} numberOfLines={1}>
          {name}
        </Text>
        {subtitulo ? (
          <Text style={styles.subtext} numberOfLines={1}>
            {subtitulo}
          </Text>
        ) : null}
      </View>

      <View style={styles.decoracaoCirculo} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    width: "48%",
    height: 135,
    borderRadius: 14,
    justifyContent: "space-between",
    alignItems: "flex-start",
    padding: 13,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  topLinha: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    zIndex: 2,
  },
  iconWrapper: {
    backgroundColor: "rgba(255,255,255,0.22)",
    borderRadius: 10,
    padding: 8,
  },
  infoWrapper: {
    width: "100%",
    zIndex: 2,
  },
  text: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
  },
  subtext: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 11,
    marginTop: 2,
    fontWeight: "500",
  },
  decoracaoCirculo: {
    position: "absolute",
    right: -20,
    bottom: -20,
    width: 85,
    height: 85,
    borderRadius: 45,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
});
