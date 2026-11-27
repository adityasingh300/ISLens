package com.islvision.islens;

import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

/**
 * Unit tests for core ISLens domain models, result DTOs, and language registry.
 */
public class ISLensLogicTest {

    @Test
    public void resultDtoRoundsConfidenceAndPreservesStability() {
        SignLanguageClassifier.Result stable =
                new SignLanguageClassifier.Result("A", 0.946f, true);
        assertEquals("A", stable.getLabel());
        assertEquals(95, stable.getConfidencePercent());
        assertTrue(stable.isStable());

        SignLanguageClassifier.Result unstable =
                new SignLanguageClassifier.Result("B", 0.421f, false);
        assertEquals(42, unstable.getConfidencePercent());
        assertFalse(unstable.isStable());
    }

    @Test
    public void languageManagerContainsExpectedLanguagesAndIsoCodes() {
        assertTrue(LanguageManager.LANGUAGES.size() >= 55);
        assertEquals("en", LanguageManager.LANGUAGES.get("English"));
        assertEquals("hi", LanguageManager.LANGUAGES.get("Hindi"));
        assertEquals("ta", LanguageManager.LANGUAGES.get("Tamil"));
        assertEquals("bn", LanguageManager.LANGUAGES.get("Bengali"));
    }

    @Test
    public void historyItemDefaultsToOriginalSentenceInEnglish() {
        HistoryActivity.HistoryItem item =
                new HistoryActivity.HistoryItem("28 Nov 2026  00:15", "HELLO WORLD");
        assertEquals("HELLO WORLD", item.originalSentence);
        assertEquals("HELLO WORLD", item.displaySentence);
        assertEquals("en", item.selectedLangCode);
        assertEquals("English", item.selectedLangName);
    }
}
