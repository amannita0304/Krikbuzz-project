
export const getPredictionPoints = (predicted, actual) => {
    const buckets = ["0-5", "6-10", "11+"];

    const predictedIndex = buckets.indexOf(predicted);
    const actualIndex = buckets.indexOf(actual);

    if (predictedIndex === actualIndex) {
        return 10;
    }

    if (Math.abs(predictedIndex - actualIndex) === 1) {
        return 3;
    }

    return 0;
};