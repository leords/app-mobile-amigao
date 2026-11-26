import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationContainer } from "@react-navigation/native";
import { View, ActivityIndicator } from "react-native";
import React, { use, useEffect, useState } from "react";
import { AuthStack } from "./AuthStack";
import { PrivateStack } from "./PrivateStack";
import { useAuth } from "../context/AuthContext";
import { buscarStorage } from "../storage/ControladorStorage";

export const AppNavigator = () => {
  const { user } = useAuth();

  return (
    <NavigationContainer>
      {user ? <PrivateStack /> : <AuthStack />}
    </NavigationContainer>
  );
};
