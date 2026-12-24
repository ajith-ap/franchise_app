import { View, Text, StyleSheet } from 'react-native'
import React from 'react'
import { Colors } from '../assets/colors';

type Props = {
    isColor?: boolean;
};

export const AppName: React.FC<Props> = ({ isColor }) => {
    return (
        <View style={styles.container}>
            <Text style={[styles.headerTextStyle, isColor && { color: Colors.appGreen }]}>Monkey
                <Text style={isColor && { color: Colors.appOrange }}>Pot</Text></Text>
            <Text style={[styles.descTextStyle, isColor && { color: Colors.text40, fontFamily: 'Poppins-Medium' }]}>Grab the Taste of Town | Fresh | Hygiene</Text>
            <Text style={[styles.typeTextStyle, isColor && { color: Colors.text10 }]}>Franchise App</Text>
        </View>
    )
}



const styles = StyleSheet.create({
    container: {
        width: '100%',
        alignItems: 'center',
    },
    headerTextStyle: {
        fontFamily: "AlfaSlabOne-Regular",
        fontSize: 36,
        color: Colors.text20,
        marginBottom: 4,
    },
    descTextStyle: {
        fontFamily: "Poppins-Bold",
        color: Colors.text20,
        fontSize: 13,
        marginBottom: 8,
    },
    typeTextStyle: {
        fontSize: 20,
        color: Colors.text20,
        fontFamily: 'Inter-Bold',

    }

})